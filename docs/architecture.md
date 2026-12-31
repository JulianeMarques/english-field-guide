# Architecture

How English Field Guide works, why it is built this way, and where it falls short.
The [README](../README.md) covers running it and the full results.

*Describes the code at `2aa797a`, 28 December 2026.*

## What it has to do

A Portuguese speaker writes one English sentence. The page returns a correction,
the rule behind it and a one-gap exercise. Four constraints shaped the design:

- **It must cost nothing to run.** If demand grows, the page may stop for the day,
  but it must never produce a bill.
- **A wrong lesson is worse than no lesson.** A learner cannot tell when the rule
  or the exercise is wrong, so an answer that fails a check is not shown.
- **No accounts.** The page stores no personal profile on the server.
- **One person maintains it.** Every part has to be worth its upkeep.

## One correction, end to end

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as Worker
    participant P as Pipeline
    participant M as Model
    B->>W: POST /api/correct
    W->>W: Limit per address
    W->>P: Sentence and language
    P->>M: Prompt, sentence, schema
    M-->>P: Answer as JSON
    P->>P: Parse, schema, field rules
    opt The sentence has a mistake
        P->>M: The exercise, gap filled in
        M-->>P: Correct, or a correction
    end
    Note over P,M: One retry, then the request fails
    P-->>W: Checked answer
    W-->>B: Answer, or a reason it failed
```

| Part | Job | Does not know about |
|---|---|---|
| `src/ui`, `src/day` | The screen, and the day's history in the browser | Which model answers |
| `src/server`, `worker` | HTTP, the limit per address, status codes | What makes an answer valid |
| `src/core` | The contract, the checks and the retry | HTTP or any vendor |
| `src/providers` | One adapter per model, behind one `complete()` function | Corrections |
| `prompt` | One text file per prompt version | Code |
| `eval` | Runs the same pipeline over labelled sentences | The page |

The boundary that matters most is around `src/core`. The Worker, the dev server,
the command line and the evaluation all call the same `correct()` function.

## Decisions

### 1. The model's answer is untrusted input

**Choice.** The model is asked for a JSON Schema, and its answer is still parsed
and validated here. A second set of rules then covers what a schema cannot say,
such as "the wrong words must appear in the sentence".

**Alternative.** Rely on the provider's structured output alone. It constrains
the shape, but `{"status": "correct"}` next to a list of mistakes has a valid shape.

**Cost.** A small validator to maintain, limited to the parts of JSON Schema this
project uses. In return, there is no validation library, and each failure is a
sentence that can be sent back to the model.

### 2. One retry, then an honest failure

**Choice.** A refused answer goes back once, with its problems listed. If the
second answer also fails, the visitor sees an error and keeps the sentence.

**Alternative.** Retry until something passes, or show the parts that did. The
first has no ceiling on time or quota. The second shows a lesson known to be broken.

**Cost.** Some visitors get no answer to a sentence the model nearly got right.

### 3. A hosted model on a plan that cannot charge

**Choice.** Gemma 4 26B on Cloudflare Workers AI, on the free plan. One Worker
serves the page and the API, and reaches the model through a binding, so there is
no API key to leak. When the daily quota is spent, calls fail.

**Alternative.** A stronger paid model, with a key and a spending cap. That is the
first thing to revisit if this became a product.

**Cost.** Availability. The quota is shared by everyone, and there is no second
provider to fall back on.

### 4. Prompts are chosen by a rule set in advance

**Choice.** 60 labelled sentences, split into 40 for choosing a prompt and 20 kept
for the final number. The bar was fixed before `v3` was measured:
at least 26 of 27 corrections, no false alarm, and all 3 off-topic texts refused.

**Alternative.** Try a few sentences and keep the prompt that feels better.

**Cost.** Each set of final sentences is good for one decision. These 20 have been
seen, so the next prompt needs new ones.

### 5. The day lives in the browser

**Choice.** History stays in local storage and starts again the next day. It goes
through the same checks as a model answer when it is loaded.

**Alternative.** A database and accounts, which would allow progress over weeks.

**Cost.** Nothing follows the learner to another device. The sentence still goes
to Cloudflare to be corrected.

## Two things that went wrong

### The prompt that read better and did worse

`v2` calls every question off topic, but the evaluation counts a question in good
English as a correct sentence, because learners need to practise questions too.
`v3` was written to remove that contradiction.

It got one more category right than `v2`, 25 of 27 against 24, and the same 27
corrections. But it refused only 1 of the 3 off-topic texts, where `v2` refused
all 3. That missed the bar, so `v2` stayed, contradiction included. The file
`prompt/v3.md` is kept as a record of the attempt.

### The exercise that was not English

For "I have 20 years old.", the model corrected the sentence and then wrote this
exercise: "How ___ you old?", with the answer "are". The shape was valid and every
field rule passed. The lesson was wrong.

1. **Read it back.** The exercise, with its gap filled, now goes to the model as
   a new sentence. It rejected its own "How are you old?".
2. **The fix was slow.** That sentence now needed a second try every time, took
   11 to 12 seconds, and sometimes failed.
3. **Make it visible.** Each reply gained a `tries` field with the problems found
   in each attempt. It showed the same exercise being refused each time.
4. **Use what the model already said.** Its correction was "How old are you?",
   which still contains the answer. Moving the gap there gives "How old ___ you?"
   without another try.

The remaining weakness is that the model checks its own work. A mistake it cannot
see when writing may also be one it cannot see when reading.

## When something fails

| What happens | What the visitor gets |
|---|---|
| The request is empty, too long or malformed | Refused before any model call |
| More than 6 requests in a minute from one address | Asked to wait |
| Two answers in a row fail the checks | An error, with the sentence kept |
| The quota is spent, or the model is down | An error, with the sentence kept |
| No reply after 25 seconds | An invitation to try again, with the sentence kept |
| The exercise check itself cannot be read | The correction, with the exercise unconfirmed |

Two details matter when reading this table. After 25 seconds only the browser
stops waiting, and nothing cancels the work on the server, so a slow request may
still spend quota. And a spent quota looks the same to the visitor as an outage.

## Cost and time

| Sentence | Model calls |
|---|---|
| Correct or off topic, accepted first time | 1 |
| With a mistake, accepted first time | 2 |
| Worst case | 4 |

Each call can write at most 800 tokens. Five requests to the live page on
30 December took 2.3, 2.8, 3.1, 3.5 and 10.4 seconds. All five passed on the first
try, so the slow one was not a retry. Its cause is not known.

## Limits

- **The published scores are older than the exercise checks.** The evaluation does
  not read exercises back, and the rules about gaps and repeated words came later.
  They refuse more answers, so the live page may fail more often than the
  0 of 20 in the README.
- **The samples are small.** They can reject a bad prompt. They cannot tell two
  good ones apart.
- **Rules and exercises have no score.** Only the correction, the category and the
  refusals are counted, and only with explanations in Portuguese.
- **One visitor can spend everyone's quota.** The limit is per minute, not per day.
- **Nothing is watching.** There are no alerts, and the project keeps no count of
  failures or retries, so a problem is found by using the page.

## What would change next

In this order, because each step protects the one after it:

1. **A daily limit per visitor**, so that one person cannot close the page for the rest.
2. **Counts of failures, retries and time**, without storing what people wrote.
3. **An evaluation of the exercises**, with new final sentences and the full
   pipeline that visitors use.
4. **A better off-topic check**, measured on many more than 5 texts.
