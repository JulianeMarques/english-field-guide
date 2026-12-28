import { describe, expect, it } from 'vitest';
import { correct, fillExercise } from '../src/core/pipeline';
import type { Answer } from '../src/core/schema';
import { loadPrompt } from '../src/prompt';
import { replayProvider } from '../src/providers/replay';
import type { Message } from '../src/providers/types';
import { asJson, exerciseIsCorrect, withError } from './answers';

const prompt = loadPrompt('v2');

/* The exercise the hosted model wrote on 27 December for "I have 20 years". */
const brokenExercise: Answer = { ...withError, exercise: { question: 'How ___ you old?', answer: 'are' } };
const readBackAsError: Answer = {
    status: 'error',
    corrected: 'How old are you?',
    errors: [{ span: 'How are you old', category: 'word_order', rule: 'The question word and old stay together: How old are you?' }],
    exercise: { question: 'How old ___ she?', answer: 'is' },
};

describe('fillExercise', () => {
    it('puts the answer in the gap', () => {
        expect(fillExercise('How ___ you old?', 'are')).toBe('How are you old?');
        expect(fillExercise('She ___ 30 years old.', 'is')).toBe('She is 30 years old.');
    });

    it('leaves out the hint in brackets', () => {
        expect(fillExercise('Last night she ___ (see) an owl.', 'saw')).toBe('Last night she saw an owl.');
        expect(fillExercise('The summit ___ (always / is) cold.', 'is always')).toBe('The summit is always cold.');
    });
});

describe('correct with checkExercise', () => {
    it('reads the filled exercise back and keeps an answer whose exercise is correct', async () => {
        const seen: Message[][] = [];
        const replay = replayProvider([asJson(withError), asJson(exerciseIsCorrect)]);
        const provider = { ...replay, complete: (messages: Message[]) => (seen.push(messages), replay.complete(messages)) };

        const outcome = await correct('I have 20 years.', { provider, prompt, checkExercise: true });

        expect(outcome).toMatchObject({ ok: true, correction: { answer: withError } });
        expect(seen).toHaveLength(2);
        expect(seen[1]?.[1]?.content).toContain('Sentence: "She is 30 years old."');
    });

    it('asks again when the filled exercise is not correct English', async () => {
        const outcome = await correct('I have 20 years.', {
            provider: replayProvider([asJson(brokenExercise), asJson(readBackAsError), asJson(withError), asJson(exerciseIsCorrect)]),
            prompt,
            checkExercise: true,
        });

        expect(outcome).toMatchObject({ ok: true, correction: { answer: withError } });
        if (outcome.ok) {
            expect(outcome.correction.attempts).toHaveLength(2);
            expect(outcome.correction.attempts[0]?.problems.join(' ')).toContain('reads "How are you old?", which is not correct English');
        }
    });

    it('fails rather than show a wrong exercise after the last attempt', async () => {
        const outcome = await correct('I have 20 years.', {
            provider: replayProvider([asJson(brokenExercise), asJson(readBackAsError), asJson(brokenExercise), asJson(readBackAsError)]),
            prompt,
            checkExercise: true,
        });

        expect(outcome.ok).toBe(false);
    });

    it('keeps the answer when the read-back cannot be understood', async () => {
        const outcome = await correct('I have 20 years.', {
            provider: replayProvider([asJson(withError), 'not json']),
            prompt,
            checkExercise: true,
        });

        expect(outcome).toMatchObject({ ok: true, correction: { answer: withError } });
    });

    it('does not read back when the sentence was correct, or when the option is off', async () => {
        const correctSentence: Answer = { ...exerciseIsCorrect };
        const one = await correct('She is 30 years old.', { provider: replayProvider([asJson(correctSentence)]), prompt, checkExercise: true });
        const off = await correct('I have 20 years.', { provider: replayProvider([asJson(brokenExercise)]), prompt });

        expect(one.ok).toBe(true);
        expect(off).toMatchObject({ ok: true, correction: { answer: brokenExercise } });
    });
});
