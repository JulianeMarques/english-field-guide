/* What the screen gets back. Shared by both sides of the request. */

import type { Answer } from '../core/schema';

export type FailReason = 'bad_request' | 'no_valid_answer' | 'unavailable' | 'too_many' | 'slow';
export type CorrectReply = { ok: true; answer: Answer } | { ok: false; reason: FailReason };
