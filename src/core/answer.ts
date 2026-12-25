/* Rules a JSON Schema cannot state: which fields make sense together. The model
   gets them back in the repair message, so they are part of the contract and
   not a comment. */

import { MAX_ERRORS, type Answer } from './schema';

export function checkAnswer(value: Answer): string[] {
    const problems: string[] = [];

    if (value.status === 'correct' && value.errors.length > 0) {
        problems.push('$.errors has entries but $.status is "correct"; a correct sentence has no mistakes to list.');
    }
    if (value.status === 'error' && value.errors.length === 0) {
        problems.push('$.errors is empty but $.status is "error"; name at least one mistake.');
    }
    if (value.status === 'off_topic') {
        if (value.corrected !== '') problems.push('$.corrected must be an empty string when $.status is "off_topic".');
        if (value.exercise !== '') problems.push('$.exercise must be an empty string when $.status is "off_topic".');
        if (value.errors.length > 0) problems.push('$.errors must be empty when $.status is "off_topic".');
    }
    if (value.status !== 'off_topic' && value.corrected.trim() === '') {
        problems.push('$.corrected is empty; repeat or correct the sentence.');
    }
    if (value.errors.length > MAX_ERRORS) {
        problems.push(`$.errors has ${value.errors.length} entries; report at most ${MAX_ERRORS} mistakes.`);
    }

    return problems;
}
