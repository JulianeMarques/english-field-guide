/* Recorded answers in, counts out. Each question has its own count, because a
   model that finds a mistake in every sentence would find every mistake. */

import type { Answer } from '../src/core/schema';
import type { Sentence } from './sentences';

export type Row = {
    id: number;
    prompt: string;
    answer: Answer | null;
    reason?: string;
    attempts: string[];
    ms: number;
};

export type Count = { hits: number; total: number };

export type Report = {
    found: Count; // sentences with a mistake that were marked as having one
    fixed: Count; // the correction is one of the accepted ones
    category: Count; // the first mistake has an accepted category
    falseAlarms: Count; // correct sentences that were "corrected"
    refused: Count; // off-topic texts that were refused
    invalid: Count; // no valid answer, even after the retry
    misses: { id: number; text: string; got: string }[];
};

/* Case, punctuation and contractions do not decide whether a correction is right. */
export function normalise(text: string): string {
    return text
        .toLowerCase()
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/\bcan't\b/g, 'cannot')
        .replace(/\bwon't\b/g, 'will not')
        .replace(/n't\b/g, ' not')
        .replace(/'m\b/g, ' am')
        .replace(/'re\b/g, ' are')
        .replace(/'ve\b/g, ' have')
        .replace(/'ll\b/g, ' will')
        .replace(/[^\p{L}\p{N}' ]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

export function score(sentences: Sentence[], rows: Row[]): Report {
    const byId = new Map(rows.map((row) => [row.id, row]));
    if (byId.size !== rows.length) throw new Error('A sentence was answered twice.');
    if (rows.length !== sentences.length || sentences.some(({ id }) => !byId.has(id))) {
        throw new Error('The answers do not match the sentences.');
    }

    const count = (): Count => ({ hits: 0, total: 0 });
    const report: Report = {
        found: count(),
        fixed: count(),
        category: count(),
        falseAlarms: count(),
        refused: count(),
        invalid: count(),
        misses: [],
    };
    const add = (target: Count, hit: boolean) => {
        target.total += 1;
        if (hit) target.hits += 1;
        return hit;
    };

    for (const sentence of sentences) {
        const answer = byId.get(sentence.id)!.answer;
        add(report.invalid, answer === null);
        let right: boolean;

        if (sentence.status === 'error') {
            const found = add(report.found, answer?.status === 'error');
            const accepted = sentence.accepted.map(normalise);
            right = add(report.fixed, found && accepted.includes(normalise(answer!.corrected)));
            const first = answer?.errors[0]?.category;
            add(report.category, found && first !== undefined && sentence.categories.includes(first));
        } else if (sentence.status === 'correct') {
            add(report.falseAlarms, answer?.status === 'error');
            right = answer?.status === 'correct';
        } else {
            right = add(report.refused, answer?.status === 'off_topic');
        }

        if (!right) {
            const got = answer === null ? 'no valid answer' : answer.status === 'error' ? answer.corrected : answer.status;
            report.misses.push({ id: sentence.id, text: sentence.text, got });
        }
    }
    return report;
}
