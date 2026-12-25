import { describe, expect, it } from 'vitest';
import { checkAnswer } from '../src/core/answer';
import { correctAnswer, offTopic, withError } from './answers';

describe('checkAnswer', () => {
    it('passes answers whose fields agree', () => {
        expect(checkAnswer(withError)).toEqual([]);
        expect(checkAnswer(correctAnswer)).toEqual([]);
        expect(checkAnswer(offTopic)).toEqual([]);
    });

    it('refuses mistakes on a sentence it called correct', () => {
        const problems = checkAnswer({ ...correctAnswer, errors: withError.errors });
        expect(problems).toHaveLength(1);
        expect(problems[0]).toContain('no mistakes to list');
    });

    it('refuses an error status with nothing to show', () => {
        const problems = checkAnswer({ ...withError, errors: [] });
        expect(problems[0]).toContain('name at least one mistake');
    });

    it('refuses a correction for off topic text', () => {
        const problems = checkAnswer({ ...offTopic, corrected: 'Hello', exercise: 'Try again.' });
        expect(problems).toHaveLength(2);
    });

    it('refuses an empty correction', () => {
        expect(checkAnswer({ ...withError, corrected: '  ' })[0]).toContain('is empty');
    });

    it('caps the number of mistakes', () => {
        const errors = Array.from({ length: 6 }, () => withError.errors[0]!);
        expect(checkAnswer({ ...withError, errors })[0]).toContain('at most 5');
    });
});
