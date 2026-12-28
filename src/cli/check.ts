/* Try one sentence against the local model:
     npm run check -- "I have 20 years"
     npm run check -- "I have 20 years" --prompt v2 --lang en
*/

import { correct } from '../core/pipeline';
import { isPromptVersion, loadPrompt, type Language } from '../prompt';
import { DEFAULT_HOST, DEFAULT_MODEL, ollamaProvider } from '../providers/ollama';

type Args = {
    sentence: string;
    prompt: string;
    lang: Language;
    host: string;
    model: string;
    json: boolean;
};

function parseArgs(argv: string[]): Args {
    const words: string[] = [];
    let prompt = 'v1';
    let lang: Language = 'pt-BR';
    let host = process.env.OLLAMA_HOST ?? DEFAULT_HOST;
    let model = process.env.OLLAMA_MODEL ?? DEFAULT_MODEL;
    let json = false;

    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        if (arg === '--prompt') {
            prompt = argv[index + 1] ?? prompt;
            index += 1;
        } else if (arg === '--lang') {
            const value = argv[index + 1];
            if (value === 'en' || value === 'pt-BR') lang = value;
            index += 1;
        } else if (arg === '--host') {
            host = argv[index + 1] ?? host;
            index += 1;
        } else if (arg === '--model') {
            model = argv[index + 1] ?? model;
            index += 1;
        } else if (arg === '--json') {
            json = true;
        } else if (arg !== undefined) {
            words.push(arg);
        }
    }

    return { sentence: words.join(' ').trim(), prompt, lang, host, model, json };
}

async function main(): Promise<void> {
    const args = parseArgs(process.argv.slice(2));

    if (args.sentence === '') {
        console.error('Give the sentence to check: npm run check -- "I have 20 years"');
        process.exit(1);
    }
    if (!isPromptVersion(args.prompt)) {
        console.error(`Unknown prompt version "${args.prompt}".`);
        process.exit(1);
    }

    const outcome = await correct(args.sentence, {
        provider: ollamaProvider({ host: args.host, model: args.model }),
        prompt: loadPrompt(args.prompt),
        lang: args.lang,
        checkExercise: true,
    });

    if (args.json) {
        console.log(JSON.stringify(outcome, null, 2));
    } else if (outcome.ok) {
        const { answer } = outcome.correction;
        console.log(`status:    ${answer.status}`);
        if (answer.corrected !== '') console.log(`corrected: ${answer.corrected}`);
        for (const error of answer.errors) {
            console.log(`- "${error.span}" (${error.category}): ${error.rule}`);
        }
        if (answer.exercise.question !== '') console.log(`exercise:  ${answer.exercise.question} (${answer.exercise.answer})`);
        console.log(`prompt: ${outcome.correction.promptVersion} · model: ${outcome.correction.model} · attempts: ${outcome.correction.attempts.length}`);
    } else {
        console.error(outcome.reason);
        for (const attempt of outcome.attempts) {
            console.error(`attempt ${attempt.index + 1}: ${attempt.text.slice(0, 200)}`);
        }
        process.exit(2);
    }

    if (!outcome.ok) process.exit(2);
}

main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    console.error('Is Ollama running, and is the model pulled? ollama pull qwen2.5:1.5b');
    process.exit(1);
});
