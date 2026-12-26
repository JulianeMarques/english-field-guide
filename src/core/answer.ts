/* Rules a JSON Schema cannot state: which fields make sense together, and
   whether the answer is about the sentence that was sent. The model
   gets them back in the repair message, so they are part of the contract and
   not a comment. */

import { MAX_ERRORS, type Answer } from './schema';

/* Case, spacing and curly quotes are not a reason to refuse an answer. */
function loose(text: string): string {
    return text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
}

/* Fields the status makes useless are emptied, not refused. Asking again for an
   empty field costs a model call, and a small model may change its verdict
   instead of the field. */
export function dropUnused(value: Answer): Answer {
    if (value.status === 'error') return value;
    return {
        ...value,
        corrected: value.status === 'off_topic' ? '' : value.corrected,
        exercise: { question: '', answer: '' },
    };
}

/* "They ___ (be) often late." with the answer "are often" would read "are often
   often late". A hint in brackets is not part of the sentence. */
function repeatsNeighbour(question: string, answer: string): boolean {
    const words = (text: string) => loose(text.replace(/\([^)]*\)/g, ' ')).match(/[\p{L}\p{N}']+/gu) ?? [];
    const [before = '', after = ''] = question.split(/_{3,}/);
    const filled = words(answer);
    return filled.length > 0 && (filled[0] === words(before).at(-1) || filled.at(-1) === words(after)[0]);
}

export function checkAnswer(value: Answer, sentence: string): string[] {
    const problems: string[] = [];

    if (value.status === 'correct' && value.errors.length > 0) {
        problems.push('$.errors has entries but $.status is "correct"; a correct sentence has no mistakes to list.');
    }
    if (value.status === 'error' && value.errors.length === 0) {
        problems.push('$.errors is empty but $.status is "error"; name at least one mistake.');
    }
    if (value.status === 'off_topic') {
        if (value.corrected !== '') problems.push('$.corrected must be an empty string when $.status is "off_topic".');
        if (value.errors.length > 0) problems.push('$.errors must be empty when $.status is "off_topic".');
    }
    if (value.status !== 'off_topic' && value.corrected.trim() === '') {
        problems.push('$.corrected is empty; repeat or correct the sentence.');
    }
    if (value.status === 'correct' && value.corrected.trim() !== '' && loose(value.corrected) !== loose(sentence)) {
        problems.push('$.corrected changes the sentence but $.status is "correct"; repeat the sentence unchanged, or use "error".');
    }
    const { question, answer } = value.exercise;
    if (value.status !== 'error' && (question !== '' || answer !== '')) {
        problems.push(`$.exercise must have empty strings when $.status is "${value.status}".`);
    }
    if (value.status === 'error') {
        /* One box on the screen, so one gap. A longer line is still one gap. */
        const gaps = question.match(/_{3,}/g)?.length ?? 0;
        if (gaps === 0) problems.push('$.exercise.question needs one gap, written as ___.');
        if (gaps > 1) problems.push(`$.exercise.question has ${gaps} gaps; keep only one, and only its words in $.exercise.answer.`);
        if (answer.trim() === '') problems.push('$.exercise.answer is empty; give the words that fill the gap.');
        if (gaps === 1 && repeatsNeighbour(question, answer)) {
            problems.push('$.exercise.answer repeats a word that is already next to the gap; give only the missing words.');
        }
        if (value.corrected.trim() === sentence.trim()) {
            problems.push('$.corrected is the original sentence but $.status is "error"; fix the mistake, or use "correct".');
        }
        value.errors.forEach((error, index) => {
            if (!loose(sentence).includes(loose(error.span))) {
                problems.push(`$.errors[${index}].span is not in the sentence; copy the wrong words exactly as they were written.`);
            }
        });
    }
    if (value.errors.length > MAX_ERRORS) {
        problems.push(`$.errors has ${value.errors.length} entries; report at most ${MAX_ERRORS} mistakes.`);
    }

    return problems;
}
