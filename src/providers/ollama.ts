/* Local model for development: Qwen2.5 1.5B through Ollama on the same machine.
   No key, no quota, and the same messages the hosted model will get. */

import type { SchemaNode } from '../core/schema';
import type { Completion, Message, Provider } from './types';

export type OllamaOptions = {
    host?: string;
    model?: string;
    temperature?: number;
    timeoutMs?: number;
};

export const DEFAULT_HOST = 'http://127.0.0.1:11434';
export const DEFAULT_MODEL = 'qwen2.5:1.5b';

type ChatBody = {
    model?: string;
    message?: { content?: string };
    prompt_eval_count?: number;
    eval_count?: number;
};

export function ollamaProvider(options: OllamaOptions = {}): Provider {
    const host = (options.host ?? process.env.OLLAMA_HOST ?? DEFAULT_HOST).replace(/\/+$/, '');
    const model = options.model ?? process.env.OLLAMA_MODEL ?? DEFAULT_MODEL;
    const temperature = options.temperature ?? 0;
    const timeoutMs = options.timeoutMs ?? 120_000;

    return {
        name: 'ollama',
        model,
        async complete(messages: Message[], schema?: SchemaNode): Promise<Completion> {
            const response = await fetch(`${host}/api/chat`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    model,
                    messages,
                    stream: false,
                    format: schema ?? 'json',
                    options: { temperature },
                }),
                signal: AbortSignal.timeout(timeoutMs),
            });

            if (!response.ok) {
                throw new Error(`Ollama answered ${response.status}: ${await response.text()}`);
            }

            const body = (await response.json()) as ChatBody;
            return {
                text: body.message?.content ?? '',
                model: body.model ?? model,
                usage: {
                    inputTokens: body.prompt_eval_count,
                    outputTokens: body.eval_count,
                },
            };
        },
    };
}
