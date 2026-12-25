import type { Answer } from '../src/core/schema';

export const withError: Answer = {
    status: 'error',
    corrected: 'I am 20 years old.',
    errors: [{ span: 'I have 20 years', category: 'verb_form', rule: 'Age uses be, not have: I am 20 years old.' }],
    exercise: 'Complete: She ___ 30 years old.',
};

export const correctAnswer: Answer = {
    status: 'correct',
    corrected: 'The turtles come back to the same beach every year.',
    errors: [],
    exercise: '',
};

export const offTopic: Answer = {
    status: 'off_topic',
    corrected: '',
    errors: [],
    exercise: '',
};

export function asJson(answer: Answer): string {
    return JSON.stringify(answer);
}
