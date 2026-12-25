import { describe, expect, it } from 'vitest';
import { RESPONSE_SCHEMA } from '../src/core/schema';
import { validate } from '../src/core/validate';
import { asJson, correctAnswer, offTopic, withError } from './answers';

describe('validate', () => {
    it('accepts a complete answer', () => {
        expect(validate(RESPONSE_SCHEMA, JSON.parse(asJson(withError))).valid).toBe(true);
        expect(validate(RESPONSE_SCHEMA, JSON.parse(asJson(correctAnswer))).valid).toBe(true);
        expect(validate(RESPONSE_SCHEMA, JSON.parse(asJson(offTopic))).valid).toBe(true);
    });

    it('names a missing field', () => {
        const result = validate(RESPONSE_SCHEMA, { status: 'correct', corrected: 'ok', errors: [] });
        expect(result.valid).toBe(false);
        expect(result.issues).toHaveLength(1);
        expect(result.issues[0]).toMatchObject({ path: '$.exercise', keyword: 'required' });
    });

    it('refuses a status outside the vocabulary', () => {
        const result = validate(RESPONSE_SCHEMA, { ...withError, status: 'wrong' });
        expect(result.valid).toBe(false);
        expect(result.issues.some((issue) => issue.keyword === 'enum' && issue.path === '$.status')).toBe(true);
    });

    it('refuses a category the schema does not know', () => {
        const value = {
            ...withError,
            errors: [{ span: 'x', category: 'tense_agreement', rule: 'r' }],
        };
        const result = validate(RESPONSE_SCHEMA, value);
        expect(result.valid).toBe(false);
        expect(result.issues[0]).toMatchObject({ path: '$.errors[0].category', keyword: 'enum' });
    });

    it('refuses an extra field', () => {
        const result = validate(RESPONSE_SCHEMA, { ...correctAnswer, score: 0.9 });
        expect(result.valid).toBe(false);
        expect(result.issues[0]).toMatchObject({ path: '$.score', keyword: 'additionalProperties' });
    });

    it('counts characters against the limits', () => {
        const result = validate(RESPONSE_SCHEMA, { ...correctAnswer, corrected: 'x'.repeat(401) });
        expect(result.valid).toBe(false);
        expect(result.issues[0]).toMatchObject({ path: '$.corrected', keyword: 'maxLength' });
    });

    it('wants an array of mistakes', () => {
        const result = validate(RESPONSE_SCHEMA, { ...withError, errors: 'I have 20 years' });
        expect(result.valid).toBe(false);
        expect(result.issues[0]).toMatchObject({ path: '$.errors', keyword: 'type' });
    });
});
