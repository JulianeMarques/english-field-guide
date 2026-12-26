import { describe, expect, it } from 'vitest';
import { correct } from '../src/core/pipeline';
import { loadPrompt } from '../src/prompt';
import { replayProvider } from '../src/providers/replay';
import { asJson, correctAnswer, withError } from './answers';

const prompt = loadPrompt('v1');

describe('correct', () => {
    it('returns the answer when the first attempt is valid', async () => {
        const outcome = await correct('I have 20 years.', {
            provider: replayProvider([asJson(withError)]),
            prompt,
        });

        expect(outcome.ok).toBe(true);
        if (outcome.ok) {
            expect(outcome.correction.answer.corrected).toBe('I am 20 years old.');
            expect(outcome.correction.attempts).toHaveLength(1);
            expect(outcome.correction.promptVersion).toBe('v1');
        }
    });

    it('asks once more, with the problems, when the shape is wrong', async () => {
        const broken = '{"status":"error","corrected":"I am 20 years old.","errors":[],"exercise":{"question":"","answer":""}}';
        const outcome = await correct('I have 20 years.', {
            provider: replayProvider([broken, asJson(withError)]),
            prompt,
        });

        expect(outcome.ok).toBe(true);
        if (outcome.ok) {
            expect(outcome.correction.attempts).toHaveLength(2);
            expect(outcome.correction.attempts[0]?.problems.join(' ')).toContain('name at least one mistake');
        }
    });

    it('drops an exercise nobody needs instead of asking again', async () => {
        const spare = { ...correctAnswer, exercise: { question: 'A ___ swims.', answer: 'turtle' } };
        const outcome = await correct(correctAnswer.corrected, { provider: replayProvider([asJson(spare)]), prompt });

        expect(outcome).toMatchObject({ ok: true, correction: { answer: correctAnswer } });
        if (outcome.ok) expect(outcome.correction.attempts).toHaveLength(1);
    });

    it('gives up after the second attempt', async () => {
        const outcome = await correct('I have 20 years.', {
            provider: replayProvider(['not json', 'still not json']),
            prompt,
        });

        expect(outcome.ok).toBe(false);
        if (!outcome.ok) {
            expect(outcome.attempts).toHaveLength(2);
            expect(outcome.reason).toContain('No valid answer in 2 attempts');
        }
    });

    it('does not call the model for an empty sentence', async () => {
        const provider = replayProvider([]);
        const outcome = await correct('   ', { provider, prompt });
        expect(outcome.ok).toBe(false);
        if (!outcome.ok) expect(outcome.reason).toContain('empty');
    });

    it('does not call the model for a sentence over the limit', async () => {
        const outcome = await correct('a'.repeat(301), { provider: replayProvider([]), prompt });
        expect(outcome.ok).toBe(false);
        if (!outcome.ok) expect(outcome.reason).toContain('limit is 300');
    });
});
