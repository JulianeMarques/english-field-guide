import { describe, expect, it } from 'vitest';
import { loadPrompt } from '../src/prompt';
import { MAX_BODY } from '../src/server/handle';
import { serve, type Env } from '../src/server/worker';
import { asJson, exerciseIsCorrect, withError } from './answers';

function env(allowed = true) {
    const keys: string[] = [];
    let calls = 0;
    const value: Env = {
        AI: {
            run: async () => {
                calls += 1;
                /* The second call reads the exercise back. */
                const answer = calls % 2 === 0 ? exerciseIsCorrect : withError;
                return { choices: [{ message: { content: asJson(answer) } }] };
            },
        },
        LIMITER: {
            limit: async ({ key }) => {
                keys.push(key);
                return { success: allowed };
            },
        },
    };
    return { value, keys, calls: () => calls };
}

const post = (body: string) =>
    new Request('https://guide.test/api/correct', { method: 'POST', body, headers: { 'cf-connecting-ip': '203.0.113.7', 'content-length': String(body.length) } });
const sentence = JSON.stringify({ sentence: 'I have 20 years.', lang: 'en' });

describe('the worker', () => {
    it('corrects a sentence', async () => {
        const { value, keys } = env();
        const response = await serve(post(sentence), value, loadPrompt('v1'));
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ ok: true, answer: withError, tries: [[]] });
        expect(keys).toEqual(['203.0.113.7']);
    });

    it('does not call the model for a visitor over the limit', async () => {
        const { value, calls } = env(false);
        const response = await serve(post(sentence), value, loadPrompt('v1'));
        expect(response.status).toBe(429);
        expect(await response.json()).toEqual({ ok: false, reason: 'too_many' });
        expect(calls()).toBe(0);
    });

    it('refuses a body that is too long', async () => {
        const { value, calls } = env();
        expect((await serve(post('a'.repeat(MAX_BODY + 1)), value, loadPrompt('v1'))).status).toBe(400);
        expect(calls()).toBe(0);
    });

    it('answers only POST /api/correct', async () => {
        const { value } = env();
        expect((await serve(new Request('https://guide.test/api/correct'), value, loadPrompt('v1'))).status).toBe(405);
        expect((await serve(new Request('https://guide.test/other'), value, loadPrompt('v1'))).status).toBe(404);
    });
});
