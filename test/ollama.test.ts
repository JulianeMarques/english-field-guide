import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { correct } from '../src/core/pipeline';
import { RESPONSE_SCHEMA } from '../src/core/schema';
import { loadPrompt } from '../src/prompt';
import { ollamaProvider } from '../src/providers/ollama';
import { asJson, withError } from './answers';

let close = () => {};
afterEach(() => close());

/* Stands in for Ollama and keeps what it was asked. */
async function listen(): Promise<{ host: string; asked: { format?: unknown }[] }> {
    const asked: { format?: unknown }[] = [];
    const server = createServer((request, response) => {
        let body = '';
        request.on('data', (chunk) => (body += chunk));
        request.on('end', () => {
            asked.push(JSON.parse(body));
            response.end(JSON.stringify({ model: 'local', message: { content: asJson(withError) } }));
        });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    close = () => server.close();
    return { host: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, asked };
}

describe('ollama', () => {
    it('holds the model to the schema of the answer', async () => {
        const { host, asked } = await listen();
        const outcome = await correct('I have 20 years.', { provider: ollamaProvider({ host }), prompt: loadPrompt('v1') });
        expect(outcome.ok).toBe(true);
        expect(asked[0]?.format).toEqual(RESPONSE_SCHEMA);
    });

    it('asks for plain JSON when there is no schema', async () => {
        const { host, asked } = await listen();
        await ollamaProvider({ host }).complete([{ role: 'user', content: 'Hi' }]);
        expect(asked[0]?.format).toBe('json');
    });
});
