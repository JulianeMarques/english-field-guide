/* What goes to the model with every prompt version. No file access here, so it
   also runs where there is no disk. */

import type { Language } from './language';

export type Prompt = {
    version: string;
    system: string;
};

export function buildUserMessage(sentence: string, lang: Language): string {
    const language = lang === 'pt-BR' ? 'Portuguese (pt-BR)' : 'English';
    return [`Sentence: "${sentence}"`, `Explain in: ${language}`].join('\n');
}
