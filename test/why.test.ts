import { describe, expect, it } from 'vitest';
import type { Row } from '../eval/score';
import type { Sentence } from '../eval/sentences';
import { explain, reasonsFor } from '../eval/why';
import { asJson, correctAnswer, withError } from './answers';

const text = 'I have 20 years.';
const noGap = asJson({ ...withError, exercise: { question: 'Complete.', answer: 'is' } });

describe('why an answer was refused', () => {
    it.each([
        ['nothing', asJson(withError), []],
        ['a cut answer', asJson(withError).slice(0, 40), ['cut short']],
        ['a missing gap', noGap, ['exercise without a gap']],
        ['two gaps', asJson({ ...withError, exercise: { question: 'I ___ ___ apples.', answer: 'bought, many' } }), ['exercise with two gaps']],
        ['a repeated word', asJson({ ...withError, exercise: { question: 'They ___ (be) often late.', answer: 'are often' } }), ['exercise answer repeats a word']],
        ['no repeated word', asJson({ ...withError, exercise: { question: 'He ___ (always/be) happy.', answer: 'is always' } }), []],
        ['a missing field', '{"status":"correct","corrected":"I have 20 years.","errors":[]}', ['$.exercise required']],
        ['an extra exercise, which is dropped', asJson({ ...correctAnswer, corrected: text, exercise: withError.exercise }), []],
    ])('names %s', (_name, answer, reasons) => {
        expect(reasonsFor(answer, text)).toEqual(reasons);
    });

    it('keeps timeouts apart, and sees a right correction inside a refused answer', () => {
        const list: Sentence[] = [1, 2].map((id) => ({ id, split: 'tune', status: 'error', text, accepted: ['I am 20 years old.'], categories: ['verb_form'] }));
        const rows: Row[] = [
            { id: 1, prompt: 'v1', answer: null, reason: 'No valid answer', attempts: ['no', noGap], ms: 9_000 },
            { id: 2, prompt: 'v1', answer: null, reason: 'timeout', attempts: [], ms: 120_000 },
        ];
        const report = explain(rows, list);
        expect(report).toContain('2 answers: 0 valid, 1 refused, 1 timed out');
        expect(report).toContain('first try 0/2, last try 1/2');
        expect(report).toContain('the only reason: exercise without a gap 1');
    });
});
