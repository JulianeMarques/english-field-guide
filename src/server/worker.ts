/* POST /api/correct on Cloudflare: check the request, check the visitor's
   limit, then the same handler as the dev server. */

import type { Prompt } from '../prompt/message';
import { workersAiProvider, type Run } from '../providers/workers-ai';
import { handleCorrect, MAX_BODY } from './handle';
import type { CorrectReply } from './reply';

export type Env = {
    AI: { run: Run };
    LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> };
};

const json = (status: number, reply: CorrectReply) => Response.json(reply, { status, headers: { 'cache-control': 'no-store' } });

export async function serve(request: Request, env: Env, prompt: Prompt): Promise<Response> {
    if (new URL(request.url).pathname !== '/api/correct') return new Response('Not found', { status: 404 });
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
    if (Number(request.headers.get('content-length')) > MAX_BODY) return json(400, { ok: false, reason: 'bad_request' });

    /* There are no accounts, so the address is the only thing that tells visitors
       apart. People behind one address share the limit. */
    const { success } = await env.LIMITER.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' });
    if (!success) return json(429, { ok: false, reason: 'too_many' });

    const provider = workersAiProvider((model, input) => env.AI.run(model, input));
    const { status, reply } = await handleCorrect(await request.text(), { provider, prompt });
    return json(status, reply);
}
