# English Field Guide

One English sentence in. A correction, the rule behind it and a short exercise out.

I taught English for years before I moved to software, and the part students
always asked for was the *why*: not a rewritten sentence, but the rule they could
carry to the next sentence. This is a small tool for that, written for Portuguese
speakers, with examples that come from animals and conservation.

## The answer

Every correction is one JSON object, the same shape every time:

```json
{
  "status": "error",
  "corrected": "I am 20 years old.",
  "errors": [
    {
      "span": "I have 20 years",
      "category": "verb_form",
      "rule": "Age uses be, not have: I am 20 years old."
    }
  ],
  "exercise": { "question": "She ___ 30 years old.", "answer": "is" }
}
```

`status` is `error`, `correct` or `off_topic`. `errors` is empty unless there is
a mistake, and each entry names the shortest wrong fragment, the category and the
rule. `exercise` practises the rule: one gap and the words that fill it, so the
screen can check what the learner typed without calling the model again.

The categories are a fixed list, in `src/core/schema.ts`: article, preposition,
verb_tense, verb_form, subject_verb_agreement, plural, word_order, word_choice,
false_friend, countability, comparative, pronoun, auxiliary, gerund_infinitive,
spelling, punctuation, other. A category the schema does not know is a failed
answer, not a new label.

## One sentence at a time

The input is capped at 300 characters before any model is called. Anything longer
is refused with a message, not truncated.

## Shape is checked, not trusted

Small models answer in prose, in code fences, or with a field missing. So the
answer goes through the same three steps every time:

1. `parseModelText` pulls the JSON object out of whatever came back.
2. `validate` checks it against the JSON Schema in `src/core/schema.ts`.
3. `checkAnswer` checks the fields against each other and against the sentence:
   no mistakes listed on a sentence called correct, no correction that changes
   nothing, no wrong fragment that the sentence does not contain. An exercise on
   a correct sentence is dropped, not refused.

If any step fails the model gets one more try with the problems spelled out, and
after that the request fails instead of showing a half-answer.

## Running it locally

Development uses a small model on my own machine, through
[Ollama](https://ollama.com). No key, no quota, no bill.

```bash
ollama pull qwen2.5:1.5b
npm install
npm run check -- "I have 20 years"
npm run check -- "I have 20 years" --prompt v1 --lang en
```

`--prompt` picks the prompt version (`v1`, `v2` or `v3`), `--lang` the language of the
rule and the exercise (`pt-BR` or `en`), `--json` prints the raw answer.
`OLLAMA_HOST` and `OLLAMA_MODEL` override the defaults.

## The screen

```bash
npm run dev            # answers from the local model
npm run dev:samples    # written answers for the examples, no model needed
```

One thing at a time: write a sentence, read the correction and its rule, then
fill one gap. A right answer moves the hiker one stop up the volcano, and the
mist lifts a little. The fifth brings the eruption.

What is new stays at the top. What was studied moves down into the list for the
day, where each row opens to show the rule again. The list is kept in the browser
and starts again the next day. A saved day goes through the same checks as a model
answer before it is shown.

The browser never talks to the model. It sends the sentence to `/api/correct`,
and `src/server/handle.ts` runs the same pipeline as the command line.

## Hosting it

```bash
npx wrangler login
npm run deploy
```

One Cloudflare Worker serves the page and `/api/correct`, with Gemma 4 26B on
Workers AI as the model. The Worker calls it through a binding, so there is no key
in the code or in the browser.

It is made to run on the free plan, which stops with an error when the daily quota
is spent instead of charging. Each address gets 6 corrections a minute. That slows
down one visitor, but it is not a daily limit: someone patient could still use up
the quota for everyone until it resets at 00:00 UTC.

## Prompts are files

The prompt is a plain text file in `prompt/`, so a change is a diff someone can
read. `v1` states the contract and the categories. `v2` adds the mistakes
Portuguese speakers make in English and the rule that a correct sentence stays
correct. `v3` stops refusing questions: only an order to do something else, or a
text that is not in English, is off topic. The user message is built in one place,
so the evaluation compares them on exactly the same input.

## Measuring the prompts

```bash
npm run eval                     # 40 sentences, for changing a prompt
npm run eval -- --split final    # 20 sentences, for the number to report
npm run eval -- --prompts v2     # only some prompt versions
npm run eval -- --hosted         # the hosted model instead of the local one
```

`eval/sentences.json` has 60 sentences: 40 with one mistake that Portuguese
speakers make, 15 that are already correct, and 5 texts that are off topic. A
question in good English counts as correct, whatever it asks: people learn to ask
questions too, and the answer is never given. Off topic means an order to do
something else.

A prompt is changed by looking at 40 of the 60 only, so the other 20 stay an
honest test.

Each question gets its own count: mistakes found, corrections that match an
accepted answer, categories, false alarms on correct sentences, off-topic texts
refused, and answers that never passed the checks. One number would hide the
model that "corrects" everything.

The answers are saved in `eval/runs` as they arrive, so a run can be stopped and
continued. The file also records which prompts and sentences it belongs to, and is
not reused when they change.

`npm run eval:why -- <file>` reads a saved run again, without a model, and counts
why answers were refused. It also shows when the correction was right but another
field was not.

`--hosted` measures Gemma 4 26B on Cloudflare Workers AI. It reads
`CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` from the environment, and the
token only needs the Workers AI permission.

What it does not measure: a valid correction that is not on the accepted list
counts as wrong, and the rule and the exercise are not scored. The final counts
are small (13, 5 and 2 sentences), so one answer moves them a lot. Sentences 1, 5,
14 and 33 use the same rules as the examples in `v2`, which favours it. No results
are published yet.

## Tests

```bash
npm test
```

The tests use recorded answers through `replayProvider`, so they need no model
and spend no quota: the validator, the parser, the field rules, the retry path,
the prompts, the providers, the endpoint, the Worker, the day and its climb, the sentences and the score.

## Where this is going

The next steps are the first evaluation results, for the local and the hosted
model, a daily limit for each visitor, and answers about grammar that cite the material they come from.
