/* The prompt lives in prompt/<version>.md so it can be read, diffed and
   rewritten without touching code. The user message is built in message.ts, the
   same way for every version, so two versions are compared on the same input. */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Prompt } from './message';

export type { Language } from './language';
export { buildUserMessage, type Prompt } from './message';

export const PROMPT_VERSIONS = ['v1', 'v2', 'v3'] as const;

export type PromptVersion = (typeof PROMPT_VERSIONS)[number];

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function isPromptVersion(value: string): value is PromptVersion {
    return (PROMPT_VERSIONS as readonly string[]).includes(value);
}

export function loadPrompt(version: PromptVersion): Prompt {
    const path = join(ROOT, 'prompt', `${version}.md`);
    return { version, system: readFileSync(path, 'utf8').trim() };
}
