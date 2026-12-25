/* Compare the prompts on the same sentences:
     npm run eval                     40 sentences, for changing a prompt
     npm run eval -- --split final    20 sentences, for the number to report
   Answers go to eval/runs, one file per model and split. */

import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { RESPONSE_SCHEMA } from '../src/core/schema';
import { loadPrompt, PROMPT_VERSIONS } from '../src/prompt';
import { ollamaProvider } from '../src/providers/ollama';
import { record } from './record';
import { score, type Count, type Row } from './score';
import { SENTENCES } from './sentences';

const LANG = 'pt-BR';

const { values } = parseArgs({ options: { split: { type: 'string', default: 'tune' }, model: { type: 'string' } } });
const { split } = values;
if (split !== 'tune' && split !== 'final') {
    console.error('--split is tune or final');
    process.exit(1);
}

const provider = ollamaProvider({ model: values.model });
const prompts = PROMPT_VERSIONS.map(loadPrompt);
const sentences = SENTENCES.filter((sentence) => sentence.split === split);
const file = `eval/runs/${provider.model.replace(/[^\w.-]/g, '-')}.${split}.jsonl`;

/* The first line says what was measured. Answers to an older prompt, list or
   schema must not be mixed with new ones. */
const digest = createHash('sha256').update(JSON.stringify([prompts, sentences, RESPONSE_SCHEMA])).digest('hex').slice(0, 12);
const header = JSON.stringify({ model: provider.model, split, lang: LANG, digest });

let done: Row[] = [];
if (existsSync(file)) {
    const [first, ...lines] = readFileSync(file, 'utf8').trim().split('\n');
    if (first !== header) {
        console.error(`${file} was recorded with other prompts, sentences or schema. Rename or delete it to start again.`);
        process.exit(1);
    }
    done = lines.map((line) => JSON.parse(line) as Row);
} else {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${header}\n`);
}

const total = sentences.length * prompts.length;
let count = done.length;
console.log(`${provider.model}, ${sentences.length} sentences, prompts ${PROMPT_VERSIONS.join(' and ')}: ${count} of ${total} already recorded`);

try {
    const rows = await record(sentences, {
        provider,
        prompts,
        lang: LANG,
        done,
        save: (row) => {
            appendFileSync(file, `${JSON.stringify(row)}\n`);
            count += 1;
            console.log(`${count}/${total}  #${row.id} ${row.prompt}  ${(row.ms / 1000).toFixed(1)}s`);
        },
    });

    const reports = prompts.map(({ version }) => ({ version, ...score(sentences, rows.filter((row) => row.prompt === version)) }));
    const show = ({ hits, total: of }: Count) => `${hits}/${of}`;
    console.table(
        Object.fromEntries(
            reports.map((report) => [
                report.version,
                {
                    'mistakes found': show(report.found),
                    'fixed right': show(report.fixed),
                    'right category': show(report.category),
                    'false alarms': show(report.falseAlarms),
                    'off topic refused': show(report.refused),
                    'no valid answer': show(report.invalid),
                },
            ]),
        ),
    );
    for (const { version, misses } of reports) {
        console.log(`\n${version}: ${misses.length} to look at`);
        for (const { id, text, got } of misses) console.log(`  #${id} ${text}\n      ${got}`);
    }
} catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(`Stopped at ${count} of ${total}. Is Ollama running? Run the same command to continue.`);
    process.exit(1);
}
