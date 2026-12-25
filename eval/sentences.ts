import { readFileSync } from 'node:fs';
import type { Category } from '../src/core/schema';

/* tune: used while changing a prompt. final: only for the number reported. */
export type Split = 'tune' | 'final';

export type Sentence = { id: number; split: Split; text: string } & (
    | { status: 'error'; accepted: string[]; categories: Category[] }
    | { status: 'correct' | 'off_topic' }
);

export const SENTENCES = JSON.parse(readFileSync(new URL('./sentences.json', import.meta.url), 'utf8')) as Sentence[];
