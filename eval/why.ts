/* Why were the answers refused? Reads recorded runs again, without a model:
     npm run eval:why -- eval/runs/qwen2.5-1.5b.tune.v1-v2.jsonl [another run] */

import { readFileSync } from 'node:fs';
import { checkAnswer, dropUnused } from '../src/core/answer';
import { parseModelText } from '../src/core/parse';
import { RESPONSE_SCHEMA, type Answer } from '../src/core/schema';
import { validate } from '../src/core/validate';
import { normalise, type Row } from './score';
import { SENTENCES, type Sentence } from './sentences';

const REASONS: [RegExp, string][] = [
    [/needs one gap/, 'exercise without a gap'],
    [/gaps; keep only one/, 'exercise with two gaps'],
    [/already next to the gap/, 'exercise answer repeats a word'],
    [/exercise\.answer is empty/, 'exercise without an answer'],
    [/errors is empty/, 'error with no mistake listed'],
    [/errors has entries/, 'correct with mistakes listed'],
    [/changes the sentence/, 'correct but changed'],
    [/is the original/, 'error but unchanged'],
    [/span is not in/, 'span not in the sentence'],
];

function read(text: string | undefined): Partial<Answer> | null {
    const parsed = parseModelText(text ?? '');
    return parsed.ok && typeof parsed.value === 'object' ? (parsed.value as Partial<Answer> | null) : null;
}

export function reasonsFor(text: string, sentence: string): string[] {
    if (text.trim() === '') return ['empty'];
    const parsed = parseModelText(text);
    if (!parsed.ok) return [/[}\]`]\s*$/.test(text) ? 'not JSON' : 'cut short'];
    const checked = validate(RESPONSE_SCHEMA, parsed.value);
    const found = checked.valid
        ? checkAnswer(dropUnused(parsed.value as Answer), sentence).map((problem) => REASONS.find(([pattern]) => pattern.test(problem))?.[1] ?? problem)
        : checked.issues.map((issue) => `${issue.path.replace(/\d+/g, 'n')} ${issue.keyword}`);
    return [...new Set(found)];
}

function tally(keys: string[]): string {
    const counts = new Map<string, number>();
    for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
    const lines = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 9);
    return lines.map(([key, count]) => `${key} ${count}`).join('; ') || 'none';
}

/* The correction alone, whatever else was wrong with the answer. */
function fixes(row: Row, sentence: Sentence, attempt: number): boolean {
    const corrected = read(row.attempts.at(attempt))?.corrected;
    return sentence.status === 'error' && typeof corrected === 'string' && sentence.accepted.map(normalise).includes(normalise(corrected));
}

export function explain(rows: Row[], sentences: Sentence[] = SENTENCES): string {
    const items = rows.map((row) => {
        const sentence = sentences.find(({ id }) => id === row.id);
        if (!sentence) throw new Error(`There is no sentence ${row.id}.`);
        return { row, sentence };
    });
    const refused = items.filter(({ row }) => row.answer === null && row.attempts.length > 0);
    const at = (attempt: number) => refused.map(({ row, sentence }) => reasonsFor(row.attempts.at(attempt) ?? '', sentence.text));
    const last = at(-1);
    const errors = items.filter(({ sentence }) => sentence.status === 'error');
    const fixed = (attempt: number) => `${errors.filter(({ row, sentence }) => fixes(row, sentence, attempt)).length}/${errors.length}`;
    const seconds = rows.map((row) => row.ms / 1000).sort((a, b) => a - b);

    /* Two short examples are enough to recognise a pattern. */
    const examples = [...new Set([refused[0], refused[refused.length >> 1]])].flatMap((item) => {
        if (!item) return [];
        return [`example #${item.row.id}: ${(item.row.attempts.at(-1) ?? '').replace(/\s+/g, ' ').slice(0, 330)}`];
    });

    return [
        `${rows.length} answers: ${rows.filter((row) => row.answer !== null).length} valid, ${refused.length} refused, ${rows.filter((row) => row.reason === 'timeout').length} timed out`,
        `seconds: median ${seconds[seconds.length >> 1]?.toFixed(0)}, longest ${seconds.at(-1)?.toFixed(0)}`,
        `corrected text is right: first try ${fixed(0)}, last try ${fixed(-1)}`,
        `refused, first try: ${tally(at(0).flat())}`,
        `refused, last try: ${tally(last.flat())}`,
        `the only reason: ${tally(last.filter((reasons) => reasons.length === 1).flat())}`,
        `expected > said: ${tally(items.map(({ row, sentence }) => `${sentence.status} > ${read(row.attempts.at(-1))?.status ?? 'nothing'}`))}`,
        ...examples,
    ].join('\n');
}

if (process.argv[1]?.endsWith('why.ts')) {
    for (const file of process.argv.slice(2)) {
        const rows = readFileSync(file, 'utf8').trim().split('\n').slice(1).map((line) => JSON.parse(line) as Row);
        for (const prompt of new Set(rows.map((row) => row.prompt))) {
            console.log(`\n${file} ${prompt}\n${explain(rows.filter((row) => row.prompt === prompt))}`);
        }
    }
}
