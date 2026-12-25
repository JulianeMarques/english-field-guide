import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { correct } from '../src/core/pipeline';
import { RESPONSE_SCHEMA } from '../src/core/schema';
import { loadPrompt } from '../src/prompt';
import { runOverHttp, WORKERS_AI_MODEL, workersAiProvider, type Run } from '../src/providers/workers-ai';
import { asJson, withError } from './answers';

const ask = (run: Run) => correct('I have 20 years.', { provider: workersAiProvider(run), prompt: loadPrompt('v1') });
const chat = (content: string) => ({ choices: [{ message: { content } }] });

describe('workers ai', () => {
    it('sends the schema and reads a chat answer', async () => {
        const asked: Record<string, unknown>[] = [];
        const outcome = await ask(async (model, input) => {
            expect(model).toBe(WORKERS_AI_MODEL);
            asked.push(input);
            return chat(asJson(withError));
        });
        expect(outcome).toMatchObject({ ok: true, correction: { answer: withError } });
        expect(asked[0]).toMatchObject({ response_format: { type: 'json_schema', json_schema: { schema: RESPONSE_SCHEMA } } });
    });

    it('reads an answer that arrives already parsed', async () => {
        expect(await ask(async () => ({ response: withError }))).toMatchObject({ ok: true });
    });

    it('tries again when the shape could not be met', async () => {
        let calls = 0;
        const outcome = await ask(async () => {
            calls += 1;
            if (calls === 1) throw new Error("5025: JSON Mode couldn't be met");
            return chat(asJson(withError));
        });
        expect(outcome.ok).toBe(true);
        expect(calls).toBe(2);
    });

    it('lets a spent quota through as an error', async () => {
        await expect(ask(() => Promise.reject(new Error('4006: daily free allocation used')))).rejects.toThrow('4006');
    });

    it('calls the same model over HTTP', async () => {
        const seen: (string | undefined)[] = [];
        const server = createServer((request, response) => {
            seen.push(request.url, request.headers.authorization);
            request.resume().on('end', () => response.end(JSON.stringify({ success: true, result: chat(asJson(withError)) })));
        });
        await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
        const host = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
        const outcome = await ask(runOverHttp({ accountId: 'abc', token: 'secret', host }));
        server.close();
        expect(outcome.ok).toBe(true);
        expect(seen).toEqual([`/client/v4/accounts/abc/ai/run/${WORKERS_AI_MODEL}`, 'Bearer secret']);
    });
});
