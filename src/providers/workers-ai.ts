/* Hosted model: Gemma 4 26B on Cloudflare Workers AI. The Worker calls it
   through its AI binding. The evaluation calls the same model over HTTP, so what
   is measured is what visitors get. */

import type { SchemaNode } from '../core/schema';
import type { Completion, Message, Provider } from './types';

export const WORKERS_AI_MODEL = '@cf/google/gemma-4-26b-a4b-it';

/* Several times a usual answer, and a ceiling on what one call can take from
   the daily quota. */
const MAX_TOKENS = 800;

export type Run = (model: string, input: Record<string, unknown>) => Promise<unknown>;

type ChatOutput = {
    choices?: { message?: { content?: string | null } }[];
    response?: unknown;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
};

/* Chat models answer in choices. Older ones answer in response, already parsed
   when they were given a schema. */
function textOf(output: ChatOutput): string {
    const content = output.choices?.[0]?.message?.content ?? output.response ?? '';
    return typeof content === 'string' ? content : JSON.stringify(content);
}

export function workersAiProvider(run: Run, model = WORKERS_AI_MODEL): Provider {
    return {
        name: 'workers-ai',
        model,
        async complete(messages: Message[], schema?: SchemaNode): Promise<Completion> {
            let output: ChatOutput;
            try {
                output = (await run(model, {
                    messages,
                    temperature: 0,
                    max_completion_tokens: MAX_TOKENS,
                    chat_template_kwargs: { enable_thinking: false },
                    response_format: schema
                        ? { type: 'json_schema', json_schema: { name: 'correction', schema, strict: true } }
                        : { type: 'json_object' },
                })) as ChatOutput;
            } catch (error) {
                /* The model answered, but not in the shape. That is a bad answer to
                   retry, not a service that is down. */
                if (error instanceof Error && error.message.includes("JSON Mode couldn't be met")) return { text: '', model };
                throw error;
            }
            return {
                text: textOf(output),
                model,
                usage: { inputTokens: output.usage?.prompt_tokens, outputTokens: output.usage?.completion_tokens },
            };
        },
    };
}

export type HttpOptions = { accountId: string; token: string; host?: string; timeoutMs?: number };

export function runOverHttp({ accountId, token, host = 'https://api.cloudflare.com', timeoutMs = 60_000 }: HttpOptions): Run {
    return async (model, input) => {
        const response = await fetch(`${host}/client/v4/accounts/${accountId}/ai/run/${model}`, {
            method: 'POST',
            headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
            body: JSON.stringify(input),
            signal: AbortSignal.timeout(timeoutMs),
        });
        const text = await response.text();
        if (!response.ok) throw new Error(`Workers AI answered ${response.status}: ${text}`);
        return (JSON.parse(text) as { result: unknown }).result;
    };
}
