/* The screen asks for a correction through this one function type, so the
   samples and the real model are interchangeable. */

import type { Language } from '../prompt/language';
import type { CorrectReply } from '../server/reply';

export type Ask = (sentence: string, lang: Language) => Promise<CorrectReply>;

export const askApi: Ask = async (sentence, lang) => {
    try {
        const response = await fetch('/api/correct', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sentence, lang }),
        });
        return (await response.json()) as CorrectReply;
    } catch {
        return { ok: false, reason: 'unavailable' };
    }
};
