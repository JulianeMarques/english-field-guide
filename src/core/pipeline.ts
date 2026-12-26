/* Sentence in, checked answer out: call the model, parse, validate the shape,
   check the fields against each other, and give it exactly one more try with
   the problems spelled out. */

import type { Language } from '../prompt/language';
import { buildUserMessage, type Prompt } from '../prompt/message';
import type { Message, Provider } from '../providers/types';
import { checkAnswer, dropUnused } from './answer';
import { parseModelText } from './parse';
import { buildRepairMessage, issueLine, sortIssues } from './repair';
import { MAX_SENTENCE, RESPONSE_SCHEMA, SCHEMA_ID, type Answer } from './schema';
import { validate } from './validate';

export type Attempt = {
    index: number;
    text: string;
    problems: string[];
};

export type Correction = {
    answer: Answer;
    attempts: Attempt[];
    model: string;
    promptVersion: string;
};

export type Outcome =
    | { ok: true; correction: Correction }
    | { ok: false; reason: string; attempts: Attempt[] };

export type CorrectOptions = {
    provider: Provider;
    prompt: Prompt;
    lang?: Language;
    maxAttempts?: number;
};

export const MAX_ATTEMPTS = 2;

function problemsFor(text: string, sentence: string): { answer: Answer | null; problems: string[] } {
    const parsed = parseModelText(text);
    if (!parsed.ok) return { answer: null, problems: [`The answer is not JSON: ${parsed.message}`] };

    const checked = validate(RESPONSE_SCHEMA, parsed.value);
    if (!checked.valid) {
        return { answer: null, problems: sortIssues(checked.issues).map(issueLine) };
    }

    const answer = dropUnused(parsed.value as Answer);
    const semantic = checkAnswer(answer, sentence);
    if (semantic.length > 0) return { answer: null, problems: semantic };

    return { answer, problems: [] };
}

export async function correct(sentence: string, options: CorrectOptions): Promise<Outcome> {
    const text = sentence.trim();
    const maxAttempts = options.maxAttempts ?? MAX_ATTEMPTS;
    const lang = options.lang ?? 'pt-BR';

    if (text === '') return { ok: false, reason: 'The sentence is empty.', attempts: [] };
    if (text.length > MAX_SENTENCE) {
        return { ok: false, reason: `The sentence has ${text.length} characters; the limit is ${MAX_SENTENCE}.`, attempts: [] };
    }

    const messages: Message[] = [
        { role: 'system', content: options.prompt.system },
        { role: 'user', content: buildUserMessage(text, lang) },
    ];
    const attempts: Attempt[] = [];
    let model = options.provider.model;

    for (let index = 0; index < maxAttempts; index += 1) {
        const completion = await options.provider.complete(messages, RESPONSE_SCHEMA);
        model = completion.model;
        const { answer, problems } = problemsFor(completion.text, text);

        attempts.push({ index, text: completion.text, problems });

        if (answer) {
            return {
                ok: true,
                correction: { answer, attempts, model, promptVersion: options.prompt.version },
            };
        }

        if (index + 1 < maxAttempts) {
            messages.push({ role: 'assistant', content: completion.text });
            messages.push({
                role: 'user',
                content: buildRepairMessage(problems, {
                    attempt: index,
                    maxAttempts,
                    schemaId: SCHEMA_ID,
                }),
            });
        }
    }

    return {
        ok: false,
        reason: `No valid answer in ${attempts.length} attempt${attempts.length === 1 ? '' : 's'}.`,
        attempts,
    };
}
