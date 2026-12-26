/* The screen asks for a correction through this one function type, so the
   samples and the real model are interchangeable. */

import type { Language } from '../prompt/language';
import type { CorrectReply } from '../server/reply';

export type Ask = (sentence: string, lang: Language) => Promise<CorrectReply>;

/* Most answers take 2 to 5 seconds, or about 11 with a second try. */
const PATIENCE = 25_000;

export const askWithin = (patience: number): Ask => async (sentence, lang) => {
    try {
        const response = await fetch('/api/correct', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sentence, lang }),
            signal: AbortSignal.timeout(patience),
        });
        return (await response.json()) as CorrectReply;
    } catch (error) {
        const slow = error instanceof Error && error.name === 'TimeoutError';
        return { ok: false, reason: slow ? 'slow' : 'unavailable' };
    }
};

/* A local model on a small machine needs longer. */
export const askApi = askWithin(import.meta.env.DEV ? 240_000 : PATIENCE);
