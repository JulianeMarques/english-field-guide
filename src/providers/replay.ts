/* Recorded answers, in order. Tests and dry runs use this: no model, no quota,
   the same pipeline. */

import type { Completion, Message, Provider } from './types';

export function replayProvider(texts: string[], model = 'replay'): Provider {
    let next = 0;

    return {
        name: 'replay',
        model,
        async complete(_messages: Message[]): Promise<Completion> {
            if (next >= texts.length) {
                throw new Error(`replay has no answer left (used ${next} of ${texts.length})`);
            }
            const text = texts[next] as string;
            next += 1;
            return { text, model };
        },
    };
}
