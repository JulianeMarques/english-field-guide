import { describe, expect, it } from 'vitest';
import { checkAnswer } from '../src/core/answer';
import { RESPONSE_SCHEMA } from '../src/core/schema';
import { validate } from '../src/core/validate';
import { STOPS } from '../src/day/day';
import { EXAMPLES } from '../src/ui/examples';
import { sampleAnswer } from '../src/ui/samples';

describe('samples', () => {
    it('are enough to reach the top', () => {
        expect(EXAMPLES).toHaveLength(STOPS);
    });

    it.each(EXAMPLES)('%s passes the checks a model answer does', (sentence) => {
        for (const lang of ['pt-BR', 'en'] as const) {
            const answer = sampleAnswer(sentence, lang)!;
            expect(validate(RESPONSE_SCHEMA, answer).issues).toEqual([]);
            expect(checkAnswer(answer, sentence)).toEqual([]);
        }
    });
});
