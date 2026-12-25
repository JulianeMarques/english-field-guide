/* One request, one correction. No framework and no HTTP types, so the dev
   server uses it today and a hosted function can use it later. */

import { correct } from '../core/pipeline';
import type { Prompt } from '../prompt/message';
import type { Provider } from '../providers/types';
import type { CorrectReply } from './reply';

export type HandleOptions = { provider: Provider; prompt: Prompt };

export async function handleCorrect(body: string, options: HandleOptions): Promise<{ status: number; reply: CorrectReply }> {
    let input: unknown;
    try {
        input = JSON.parse(body);
    } catch {
        input = null;
    }
    const { sentence, lang } = (input ?? {}) as { sentence?: unknown; lang?: unknown };
    if (typeof sentence !== 'string' || (lang !== 'pt-BR' && lang !== 'en')) {
        return { status: 400, reply: { ok: false, reason: 'bad_request' } };
    }

    try {
        const outcome = await correct(sentence, { ...options, lang });
        if (outcome.ok) return { status: 200, reply: { ok: true, answer: outcome.correction.answer } };
        /* No attempts means the sentence was refused before any model call. */
        return outcome.attempts.length === 0
            ? { status: 400, reply: { ok: false, reason: 'bad_request' } }
            : { status: 502, reply: { ok: false, reason: 'no_valid_answer' } };
    } catch {
        return { status: 503, reply: { ok: false, reason: 'unavailable' } };
    }
}
