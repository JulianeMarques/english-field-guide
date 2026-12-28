import type { Answer } from '../src/core/schema';

export const withError: Answer = {
    status: 'error',
    corrected: 'I am 20 years old.',
    errors: [{ span: 'I have 20 years', category: 'verb_form', rule: 'Age uses be, not have: I am 20 years old.' }],
    exercise: { question: 'She ___ 30 years old.', answer: 'is' },
};

/* The model reading withError's exercise, "She is 30 years old.", back as a sentence. */
export const exerciseIsCorrect: Answer = {
    status: 'correct',
    corrected: 'She is 30 years old.',
    errors: [],
    exercise: { question: '', answer: '' },
};

export const correctAnswer: Answer = {
    status: 'correct',
    corrected: 'The turtles come back to the same beach every year.',
    errors: [],
    exercise: { question: '', answer: '' },
};

export const offTopic: Answer = {
    status: 'off_topic',
    corrected: '',
    errors: [],
    exercise: { question: '', answer: '' },
};

export function asJson(answer: Answer): string {
    return JSON.stringify(answer);
}
