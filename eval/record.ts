/* Asks the model for every sentence that has no recorded answer yet. A local
   model is slow, so each answer is handed over as soon as it arrives and a run
   that was stopped continues where it was. */

import { correct } from '../src/core/pipeline';
import type { Language, Prompt } from '../src/prompt';
import type { Provider } from '../src/providers/types';
import type { Row } from './score';
import type { Sentence } from './sentences';

export type RecordOptions = {
    provider: Provider;
    prompts: Prompt[];
    lang: Language;
    done: Row[];
    save: (row: Row) => void;
};

export async function record(sentences: Sentence[], options: RecordOptions): Promise<Row[]> {
    const rows = [...options.done];
    for (const { id, text } of sentences) {
        for (const prompt of options.prompts) {
            if (rows.some((row) => row.id === id && row.prompt === prompt.version)) continue;

            const start = performance.now();
            let row: Omit<Row, 'ms'>;
            try {
                const outcome = await correct(text, { provider: options.provider, prompt, lang: options.lang });
                row = outcome.ok
                    ? { id, prompt: prompt.version, answer: outcome.correction.answer, attempts: outcome.correction.attempts.map((attempt) => attempt.text) }
                    : { id, prompt: prompt.version, answer: null, reason: outcome.reason, attempts: outcome.attempts.map((attempt) => attempt.text) };
            } catch (error) {
                /* Too slow is a result. Anything else, such as Ollama being off, stops the run. */
                if (!(error instanceof Error) || error.name !== 'TimeoutError') throw error;
                row = { id, prompt: prompt.version, answer: null, reason: 'timeout', attempts: [] };
            }
            const complete = { ...row, ms: Math.round(performance.now() - start) };
            rows.push(complete);
            options.save(complete);
        }
    }
    return rows;
}
