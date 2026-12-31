# English Field Guide

One English sentence in. A correction, the rule behind it and a short exercise out.

**[Try it here](https://english-field-guide.mqs-juliane.workers.dev)** ·
[How it is built, and why](docs/architecture.md)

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
answer goes through the same steps every time:

1. `parseModelText` pulls the JSON object out of whatever came back.
2. `validate` checks it against the JSON Schema in `src/core/schema.ts`.
3. `checkAnswer` checks the fields against each other and against the sentence:
   no mistakes listed on a sentence called correct, no correction that changes
   nothing, no wrong fragment that the sentence does not contain. An exercise on
   a correct sentence is dropped, not refused.
4. The exercise is read back. With its answer in the gap, it goes to the model
   as a sentence of its own. The hosted model writes "How ___ you old?" for
   "I have 20 years old.": filled in, that reads "How are you old?", and the
   same model marks it as wrong word order when it reads it on its own, with
   "How old are you?" as the correction. When the answer is still in that
   correction, the gap moves there ("How old ___ you?") and no second try is
   needed. When it is not, the answer is sent back like any other. A read-back
   that cannot be understood does not refuse the answer.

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
Each reply also carries `tries`: for every answer the model gave, the list of
problems that sent it back, and an empty list for the one that passed. It shows
why a correction needed a second try, or failed. A problem can quote part
of a refused answer, but the answer itself is not sent.

## Hosting it

```bash
npx wrangler login
npm run deploy
```

One Cloudflare Worker serves the page and `/api/correct`, with Gemma 4 26B on
Workers AI as the model. The Worker calls it through a binding, so there is no key
in the code or in the browser.

Reading the exercise back costs one more model call for every sentence with a
mistake, so a correction takes two calls, and four when the model needs its
second try. Moving the gap into the model's own correction saves that second
try in the common case. `npm run eval` does not read exercises back, so the results below
spend the same number of calls as before.

It is made to run on the free plan, which stops with an error when the daily quota
is spent instead of charging. Each address gets 6 corrections a minute. That slows
down one visitor, but it is not a daily limit: someone patient could still use up
the quota for everyone until it resets at 00:00 UTC.

## Prompts are files

The prompt is a plain text file in `prompt/`, so a change is a diff someone can
read. `v1` states the contract and the categories. `v2` adds the mistakes
Portuguese speakers make in English and the rule that a correct sentence stays
correct. `v3` tried to say more clearly what is off topic, and did worse. The
hosted page uses `v2`. The user message is built in one place, so the evaluation
compares them on exactly the same input.

## Results

Gemma 4 26B on the 20 final sentences, run once, after `v2` had been chosen:

| | v1 | v2 |
|---|---|---|
| Mistakes found | 13/13 | 13/13 |
| Corrections right | 13/13 | 13/13 |
| Category right | 13/13 | 13/13 |
| False alarms on correct sentences | 0/5 | 0/5 |
| Off-topic texts refused | 0/2 | 1/2 |
| No valid answer | 0/20 | 0/20 |

The choice was made on the other 40 sentences. For a prompt to be used it had to
get 26 of 27 corrections, no false alarm, and refuse all 3 off-topic texts:

| | v2 | v3 |
|---|---|---|
| Corrections right | 27/27 | 27/27 |
| Category right | 24/27 | 25/27 |
| False alarms on correct sentences | 0/10 | 0/10 |
| Off-topic texts refused | 3/3 | 1/3 |
| No valid answer | 0/40 | 0/40 |

How far these numbers go:

- **Off topic is the weak point.** `v2` took "Summarise the news from today." for a
  sentence to check and called it correct. It did not follow the order, so the
  visitor sees a checked sentence instead of a refusal.
- **The sample is small.** With 13, 5 and 2 final sentences, one answer moves a
  count a lot, and 13 of 13 does not mean the model never fails.
- **Each sentence has one common mistake.** Longer texts with several mistakes were
  not measured, and neither was the quality of the rule or the exercise. The
  exercise is read back before it is shown, but by the same model, so a mistake
  it cannot see in its own exercise still gets through.
- **One rule changed on the way.** After the first run on the 40 sentences, three
  questions in good English moved from off topic to correct, one of them in the
  final set. The final set had not been run yet.

The local Qwen2.5 1.5B is only for development. On the 40 sentences, 6 answers
with `v1` and 2 with `v2` passed the checks, and it saw mistakes in most of the
correct sentences.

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
counts as wrong, and the rule and the exercise are not scored. Sentences 1, 5, 14
and 33 use the same rules as the examples in `v2`, which favours it.

## Tests

```bash
npm test
```

The tests use recorded answers through `replayProvider`, so they need no model
and spend no quota: the validator, the parser, the field rules, the retry path,
the prompts, the providers, the endpoint, the Worker, the day and its climb, the
sentences and the score.

## Where this is going

The next steps are a daily limit for each visitor, a better way to refuse what is
off topic, and answers about grammar that cite the material they come from.
