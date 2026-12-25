import { describe, expect, it } from 'vitest';
import { climbed, dateKey, isRight, newDay, reduce, restoreDay, type Action, type Day } from '../src/day/day';
import { markChanges } from '../src/day/marks';
import { correctAnswer, offTopic, withError } from './answers';

const DATE = '2026-12-25';
const run = (day: Day, ...actions: Action[]) => actions.reduce(reduce, day);
const sent = (sentence = 'I have 20 years.') => run(newDay(DATE), { type: 'send', sentence });
const reading = () => run(sent(), { type: 'answer', answer: withError });

describe('a sentence', () => {
    it('goes from written to read, and waits for the exercise', () => {
        const day = reading();
        expect(day).toMatchObject({ step: 'read', draft: '', current: { sentence: 'I have 20 years.', practised: false } });
        expect(climbed(day)).toBe(0);
    });

    it('climbs one stop when the exercise is right, and moves to the top of the day', () => {
        const first = run(reading(), { type: 'practise' }, { type: 'try', gap: ' Is ' });
        expect(first).toMatchObject({ step: 'write', notice: 'right', current: null });
        const second = run(first, { type: 'send', sentence: correctAnswer.corrected }, { type: 'answer', answer: correctAnswer }, { type: 'later' });
        expect(second.entries.map((entry) => entry.sentence)).toEqual([correctAnswer.corrected, 'I have 20 years.']);
        expect(climbed(second)).toBe(1);
    });

    it('stays on the exercise when the gap is wrong', () => {
        const day = run(reading(), { type: 'practise' }, { type: 'try', gap: 'has' });
        expect(day).toMatchObject({ step: 'practise', notice: 'wrong', entries: [] });
    });

    it('can be left for later and practised from the list', () => {
        const later = run(reading(), { type: 'later' });
        expect(later.entries[0]?.practised).toBe(false);
        const done = run(later, { type: 'resume', index: 0 }, { type: 'try', gap: 'is' });
        expect(done.entries).toHaveLength(1);
        expect(climbed(done)).toBe(1);
    });

    it('counts once, even when it is sent again', () => {
        const done = run(reading(), { type: 'try', gap: 'is' });
        const again = run(done, { type: 'send', sentence: 'i have 20 years' }, { type: 'answer', answer: withError });
        expect(climbed(run(again, { type: 'try', gap: 'is' }))).toBe(1);
        expect(climbed(run(again, { type: 'later' }))).toBe(1);
    });

    it('keeps the text when it cannot be corrected', () => {
        expect(run(sent('Tell me a joke.'), { type: 'answer', answer: offTopic })).toMatchObject({ step: 'write', notice: 'off_topic', draft: 'Tell me a joke.' });
        expect(run(sent(), { type: 'fail', notice: 'unavailable' })).toMatchObject({ step: 'write', draft: 'I have 20 years.' });
    });

    it('does not lose the open sentence when another one is resumed', () => {
        const later = run(reading(), { type: 'later' }, { type: 'send', sentence: 'I has 20 years.' });
        const open = run(later, { type: 'answer', answer: { ...withError, errors: [{ ...withError.errors[0]!, span: 'has' }] } });
        const day = run(open, { type: 'resume', index: 0 });
        expect(day.current?.sentence).toBe('I have 20 years.');
        expect(day.entries.map((entry) => entry.sentence)).toEqual(['I has 20 years.']);
    });
});

describe('a new date', () => {
    it('empties the list and keeps what was being written', () => {
        const day = run(reading(), { type: 'later' }, { type: 'draft', text: 'The owl' });
        expect(run(day, { type: 'date', date: '2026-12-26' })).toEqual({ ...newDay('2026-12-26'), draft: 'The owl' });
        expect(run(day, { type: 'date', date: DATE })).toBe(day);
    });
});

describe('the climb', () => {
    it('stops at the summit', () => {
        const entry = { sentence: 'x', answer: withError, practised: true };
        expect(climbed({ ...newDay(DATE), entries: Array(7).fill(entry) })).toBe(5);
    });
});

describe('restoreDay', () => {
    it('brings back the same day', () => {
        const day = run(reading(), { type: 'later' });
        expect(restoreDay(JSON.stringify(day), DATE)).toEqual(day);
        expect(restoreDay(JSON.stringify(reading()), DATE).step).toBe('read');
    });

    it('starts fresh on another day, and keeps the language', () => {
        const day = run(reading(), { type: 'later' }, { type: 'lang', lang: 'en' });
        expect(restoreDay(JSON.stringify(day), '2026-12-26')).toEqual(newDay('2026-12-26', 'en'));
    });

    it('goes back to writing if the page closed while waiting', () => {
        expect(restoreDay(JSON.stringify(sent()), DATE)).toMatchObject({ step: 'write', draft: 'I have 20 years.' });
    });

    it.each([null, '', 'nope', 'null', '{"date":"2026-12-25","entries":[{"sentence":"x"}]}', '{"date":"2026-12-25","entries":[null]}'])(
        'ignores %j',
        (saved) => expect(restoreDay(saved, DATE)).toEqual(newDay(DATE)),
    );
});

describe('helpers', () => {
    it('uses the local date', () => {
        expect(dateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    });

    it('forgives case and punctuation in the gap, but not an empty one', () => {
        expect(isRight('Is.', 'is')).toBe(true);
        expect(isRight(' ', 'is')).toBe(false);
    });

    it.each([
        ['He depends of it.', 'He depends on it.', ['on']],
        ['We see two condor here.', 'We saw two condors here.', ['saw', 'condors']],
        ['She is nurse.', 'She is a nurse.', ['a']],
        ['She always is first.', 'She is always first.', ['always']],
        ['Fine as it is.', 'Fine as it is.', []],
    ])('marks what changed in %j', (before, after, changed) => {
        const pieces = markChanges(before, after);
        expect(pieces.filter((piece) => piece.changed).map((piece) => piece.text)).toEqual(changed);
        expect(pieces.map((piece) => piece.text).join(' ')).toBe(after);
    });
});
