/* What the screen gets back. Shared by both sides of the request. */

import type { Answer } from '../core/schema';

export type FailReason = 'bad_request' | 'no_valid_answer' | 'unavailable' | 'too_many' | 'slow';
/* tries: what was wrong with each answer the model gave, in order, an empty
   list for the one that passed. It says why a correction took a second try or
   failed without showing the model's text. Not sent when no model was called. */
export type CorrectReply =
    | { ok: true; answer: Answer; tries?: string[][] }
    | { ok: false; reason: FailReason; tries?: string[][] };
