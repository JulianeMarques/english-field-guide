/* The day as plain data: what is on screen now, and what was already studied,
   newest first. Every change goes through reduce, so it can be tested without
   a browser. */

import { checkAnswer } from '../core/answer';
import { RESPONSE_SCHEMA, type Answer } from '../core/schema';
import { validate } from '../core/validate';
import type { Language } from '../prompt/language';

export const STOPS = 5;

export type Entry = { sentence: string; answer: Answer; practised: boolean };
export type Step = 'write' | 'wait' | 'read' | 'practise';
export type Notice = 'off_topic' | 'bad_request' | 'no_valid_answer' | 'unavailable' | 'too_many' | 'slow' | 'wrong' | 'right';

export type Day = {
    date: string;
    lang: Language;
    step: Step;
    draft: string;
    current: Entry | null;
    notice: Notice | null;
    entries: Entry[];
};

export type Action =
    | { type: 'draft'; text: string }
    | { type: 'send'; sentence: string }
    | { type: 'answer'; answer: Answer }
    | { type: 'fail'; notice: Notice }
    | { type: 'practise' }
    | { type: 'rule' }
    | { type: 'later' }
    | { type: 'try'; gap: string }
    | { type: 'resume'; index: number }
    | { type: 'lang'; lang: Language }
    | { type: 'date'; date: string };

export function dateKey(now: Date): string {
    const two = (value: number) => String(value).padStart(2, '0');
    return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export function newDay(date: string, lang: Language = 'pt-BR'): Day {
    return { date, lang, step: 'write', draft: '', current: null, notice: null, entries: [] };
}

export function climbed(day: Day): number {
    return Math.min(STOPS, day.entries.filter((entry) => entry.practised).length);
}

const plain = (text: string) =>
    text.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^\p{L}\p{N}' ]/gu, ' ').replace(/\s+/g, ' ').trim();

export const isRight = (gap: string, answer: string) => plain(gap) !== '' && plain(gap) === plain(answer);

/* The same sentence counts once, so repeating it does not move the hiker. */
function file(day: Day, practised: boolean): Day {
    const { current } = day;
    if (!current) return day;
    const same = (entry: Entry) => plain(entry.sentence) === plain(current.sentence);
    const before = day.entries.some((entry) => same(entry) && entry.practised);
    return {
        ...day,
        current: null,
        entries: [{ ...current, practised: practised || before }, ...day.entries.filter((entry) => !same(entry))],
    };
}

export function reduce(day: Day, action: Action): Day {
    switch (action.type) {
        case 'draft':
            return { ...day, draft: action.text };
        case 'send':
            return { ...day, step: 'wait', draft: action.sentence.trim(), notice: null };
        case 'answer': {
            if (day.step !== 'wait') return day;
            if (action.answer.status === 'off_topic') return { ...day, step: 'write', notice: 'off_topic' };
            return { ...day, step: 'read', draft: '', current: { sentence: day.draft, answer: action.answer, practised: false } };
        }
        case 'fail':
            return day.step === 'wait' ? { ...day, step: 'write', notice: action.notice } : day;
        case 'practise':
            return { ...day, step: 'practise', notice: null };
        case 'rule':
            return { ...day, step: 'read', notice: null };
        case 'later':
            return { ...file(day, false), step: 'write', notice: null };
        case 'try': {
            if (!day.current) return day;
            if (!isRight(action.gap, day.current.answer.exercise.answer)) return { ...day, notice: 'wrong' };
            return { ...file(day, true), step: 'write', notice: 'right' };
        }
        case 'resume': {
            const entry = day.entries[action.index];
            if (!entry || day.step === 'wait') return day;
            const filed = file(day, false);
            return { ...filed, step: 'practise', notice: null, current: entry, entries: filed.entries.filter((item) => item !== entry) };
        }
        case 'lang':
            return { ...day, lang: action.lang };
        case 'date':
            /* A page left open overnight starts the new day, and keeps the draft. */
            return action.date === day.date || day.step === 'wait' ? day : { ...newDay(action.date, day.lang), draft: day.draft };
    }
}

function isEntry(value: unknown): value is Entry {
    const entry = value as Entry | null;
    return (
        typeof entry?.sentence === 'string' &&
        typeof entry.practised === 'boolean' &&
        validate(RESPONSE_SCHEMA, entry.answer).valid &&
        checkAnswer(entry.answer, entry.sentence).length === 0
    );
}

/* A saved day comes back only if it is today's and every entry still passes the
   same checks a model answer does. Otherwise the day starts fresh. */
export function restoreDay(saved: string | null, date: string): Day {
    const fresh = newDay(date);
    if (!saved) return fresh;
    try {
        const day = JSON.parse(saved) as Partial<Day> | null;
        const lang: Language = day?.lang === 'en' ? 'en' : 'pt-BR';
        if (day?.date !== date || !Array.isArray(day.entries) || !day.entries.every(isEntry)) return newDay(date, lang);
        const current = isEntry(day.current) ? day.current : null;
        const step = current && (day.step === 'read' || day.step === 'practise') ? day.step : 'write';
        return { ...fresh, lang, step, current, draft: typeof day.draft === 'string' ? day.draft : '', entries: day.entries };
    } catch {
        return fresh;
    }
}
