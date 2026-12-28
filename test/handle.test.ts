import { describe, expect, it } from 'vitest';
import { loadPrompt } from '../src/prompt';
import { replayProvider } from '../src/providers/replay';
import { handleCorrect } from '../src/server/handle';
import { asJson, exerciseIsCorrect, withError } from './answers';

const prompt = loadPrompt('v1');
const send = (body: unknown, ...answers: string[]) =>
    handleCorrect(typeof body === 'string' ? body : JSON.stringify(body), { provider: replayProvider(answers), prompt });

describe('handleCorrect', () => {
    it('returns the checked answer', async () => {
        const result = await send({ sentence: 'I have 20 years.', lang: 'en' }, asJson(withError), asJson(exerciseIsCorrect));
        expect(result).toEqual({ status: 200, reply: { ok: true, answer: withError, tries: [[]] } });
    });

    it.each([
        ['text that is not JSON', 'hello'],
        ['no sentence', { lang: 'en' }],
        ['an unknown language', { sentence: 'Hi.', lang: 'fr' }],
        ['an empty sentence', { sentence: ' ', lang: 'en' }],
        ['a sentence over the limit', { sentence: 'a'.repeat(301), lang: 'en' }],
    ])('refuses %s without calling the model', async (_name, body) => {
        expect(await send(body)).toEqual({ status: 400, reply: { ok: false, reason: 'bad_request' } });
    });

    it('says when the model never gave a valid answer', async () => {
        const result = await send({ sentence: 'I have 20 years.', lang: 'en' }, 'no', 'no');
        expect(result).toMatchObject({ status: 502, reply: { ok: false, reason: 'no_valid_answer' } });
        if (!result.reply.ok) {
            expect(result.reply.tries).toHaveLength(2);
            expect(result.reply.tries?.[0]?.[0]).toContain('not JSON');
        }
    });

    it('says when the model cannot be reached', async () => {
        const result = await send({ sentence: 'I have 20 years.', lang: 'en' });
        expect(result).toEqual({ status: 503, reply: { ok: false, reason: 'unavailable' } });
    });
});
