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
  "exercise": "Complete: She ___ 30 years old."
}
```

`status` is `error`, `correct` or `off_topic`. `errors` is empty unless there is
a mistake, and each entry names the shortest wrong fragment, the category and the
rule. `exercise` practises the rule.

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
3. `checkAnswer` checks the fields against each other: no mistakes listed on a
   sentence called correct, no empty correction, nothing but an empty string for
   off-topic text.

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

`--prompt` picks the prompt version (`v1` or `v2`), `--lang` the language of the
rule and the exercise (`pt-BR` or `en`), `--json` prints the raw answer.
`OLLAMA_HOST` and `OLLAMA_MODEL` override the defaults.

## Prompts are files

Each prompt version is a plain text file in `prompt/`, so a change is a diff
someone can read. `v1` states the contract. `v2` adds the mistakes Portuguese
speakers actually make in English (age with *have*, *since* with the present
perfect, *people is*, countable nouns, false friends) and the rule that a correct
sentence stays correct. The user message is built in one place, so two versions
are compared on exactly the same input.

## Tests

```bash
npm test
```

The tests use recorded answers through `replayProvider`, so they need no model
and spend no quota: the validator, the parser, the field rules, the retry path and
the prompts.

## Where this is going

The corrections run today on a local model. The next steps are a hosted model
behind one provider interface, a small screen, a per-visitor limit, and answers
about grammar that cite the material they come from.
