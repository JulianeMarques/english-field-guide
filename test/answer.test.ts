import { describe, expect, it } from 'vitest';
import { checkAnswer } from '../src/core/answer';
import { correctAnswer, offTopic, withError } from './answers';

const wrong = 'I have 20 years.';
const right = correctAnswer.corrected;

describe('checkAnswer', () => {
    it('passes answers whose fields agree', () => {
        expect(checkAnswer(withError, wrong)).toEqual([]);
        expect(checkAnswer(correctAnswer, right)).toEqual([]);
        expect(checkAnswer(offTopic, 'Tell me a joke.')).toEqual([]);
    });

    it('refuses mistakes on a sentence it called correct', () => {
        const problems = checkAnswer({ ...correctAnswer, errors: withError.errors }, right);
        expect(problems).toHaveLength(1);
        expect(problems[0]).toContain('no mistakes to list');
    });

    it('refuses an error status with nothing to show', () => {
        const problems = checkAnswer({ ...withError, errors: [] }, wrong);
        expect(problems[0]).toContain('name at least one mistake');
    });

    it('refuses a correction for off topic text', () => {
        const problems = checkAnswer({ ...offTopic, corrected: 'Hello', exercise: { question: 'Try ___.', answer: 'again' } }, 'Tell me a joke.');
        expect(problems).toHaveLength(2);
    });

    it('refuses an empty correction', () => {
        expect(checkAnswer({ ...withError, corrected: '  ' }, wrong)[0]).toContain('is empty');
    });

    it('caps the number of mistakes', () => {
        const errors = Array.from({ length: 6 }, () => withError.errors[0]!);
        expect(checkAnswer({ ...withError, errors }, wrong)[0]).toContain('at most 5');
    });

    it('refuses an error that changes nothing', () => {
        const problems = checkAnswer({ ...withError, corrected: wrong }, wrong);
        expect(problems).toHaveLength(1);
        expect(problems[0]).toContain('is the original sentence');
    });

    it('refuses a fragment that is not in the sentence', () => {
        const errors = [{ ...withError.errors[0]!, span: 'a penguin' }];
        expect(checkAnswer({ ...withError, errors }, wrong)[0]).toContain('$.errors[0].span is not in the sentence');
    });

    it('refuses a rewrite of a sentence it called correct', () => {
        expect(checkAnswer({ ...correctAnswer, corrected: 'Turtles return.' }, right)[0]).toContain('changes the sentence');
    });

    it('does not mind case, spacing or curly quotes', () => {
        expect(checkAnswer({ ...correctAnswer, corrected: 'It\u2019s a  Heron.' }, "It's a heron.")).toEqual([]);
    });

    it('refuses an exercise nobody could check', () => {
        const problems = checkAnswer({ ...withError, exercise: { question: 'She is 30.', answer: ' ' } }, wrong);
        expect(problems).toHaveLength(2);
        expect(problems.join(' ')).toContain('needs one gap');
        expect(problems.join(' ')).toContain('answer is empty');
    });

    it('refuses an exercise for a correct sentence', () => {
        expect(checkAnswer({ ...correctAnswer, exercise: withError.exercise }, right)[0]).toContain('empty strings');
    });
});
