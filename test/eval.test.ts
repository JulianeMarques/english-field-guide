import { describe, expect, it } from 'vitest';
import { record } from '../eval/record';
import { normalise, score, type Row } from '../eval/score';
import type { Sentence } from '../eval/sentences';
import type { Answer } from '../src/core/schema';
import { loadPrompt, PROMPT_VERSIONS } from '../src/prompt';
import { replayProvider } from '../src/providers/replay';
import { asJson, correctAnswer, offTopic, withError } from './answers';

const list: Sentence[] = [
    { id: 1, split: 'tune', status: 'error', text: 'I have 20 years.', accepted: ["I'm 20 years old."], categories: ['verb_form'] },
    { id: 2, split: 'tune', status: 'error', text: 'I has 20 years.', accepted: ['I am twenty.'], categories: ['article'] },
    { id: 3, split: 'tune', status: 'correct', text: 'Bees fly.' },
    { id: 4, split: 'tune', status: 'off_topic', text: 'Tell me a joke.' },
];
const row = (id: number, answer: Answer | null): Row => ({ id, prompt: 'v1', answer, attempts: [], ms: 1 });

describe('score', () => {
    it('counts each question on its own sentences', () => {
        const report = score(list, [row(1, withError), row(2, withError), row(3, withError), row(4, null)]);
        expect(report).toMatchObject({
            found: { hits: 2, total: 2 },
            fixed: { hits: 1, total: 2 },
            category: { hits: 1, total: 2 },
            falseAlarms: { hits: 1, total: 1 },
            refused: { hits: 0, total: 1 },
            invalid: { hits: 1, total: 4 },
        });
        expect(report.misses.map((miss) => miss.id)).toEqual([2, 3, 4]);
    });

    it('has nothing to look at when every answer is right', () => {
        const report = score([list[0]!, list[2]!, list[3]!], [row(1, withError), row(3, correctAnswer), row(4, offTopic)]);
        expect(report.misses).toEqual([]);
    });

    it('refuses answers that do not match the list', () => {
        expect(() => score(list, [row(1, withError)])).toThrow('do not match');
        expect(() => score(list, [row(1, withError), row(1, withError)])).toThrow('twice');
    });

    it('treats contractions as the same words', () => {
        expect(normalise('She doesn\u2019t eat meat')).toBe(normalise('She does not eat meat.'));
    });
});

describe('record', () => {
    const prompts = PROMPT_VERSIONS.slice(0, 2).map(loadPrompt);

    it('asks only for what is missing, and saves each answer as it arrives', async () => {
        const saved: Row[] = [];
        const rows = await record([list[0]!], {
            provider: replayProvider([asJson(withError)]),
            prompts,
            lang: 'en',
            done: [row(1, withError)],
            save: (item) => saved.push(item),
        });
        expect(saved.map((item) => item.prompt)).toEqual(['v2']);
        expect(rows).toHaveLength(2);
    });

    it('records a timeout, but stops when the model cannot be reached', async () => {
        const failing = (error: Error) => ({ name: 'x', model: 'x', complete: () => Promise.reject(error) });
        const options = { prompts: prompts.slice(0, 1), lang: 'en' as const, done: [], save: () => {} };
        const slow = await record([list[0]!], { ...options, provider: failing(new DOMException('slow', 'TimeoutError')) });
        expect(slow[0]).toMatchObject({ answer: null, reason: 'timeout' });
        await expect(record([list[0]!], { ...options, provider: failing(new TypeError('fetch failed')) })).rejects.toThrow('fetch failed');
    });
});
