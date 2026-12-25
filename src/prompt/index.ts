/* The prompt lives in prompt/<version>.md so it can be read, diffed and
   rewritten without touching code. The user message is built here, the same
   way for every version, so two versions are compared on the same input. */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Language } from './language';

export type { Language };

export type Prompt = {
    version: string;
    system: string;
};

export const PROMPT_VERSIONS = ['v1', 'v2'] as const;

export type PromptVersion = (typeof PROMPT_VERSIONS)[number];

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function isPromptVersion(value: string): value is PromptVersion {
    return (PROMPT_VERSIONS as readonly string[]).includes(value);
}

export function loadPrompt(version: PromptVersion): Prompt {
    const path = join(ROOT, 'prompt', `${version}.md`);
    return { version, system: readFileSync(path, 'utf8').trim() };
}

export function buildUserMessage(sentence: string, lang: Language): string {
    const language = lang === 'pt-BR' ? 'Portuguese (pt-BR)' : 'English';
    return [`Sentence: "${sentence}"`, `Explain in: ${language}`].join('\n');
}
