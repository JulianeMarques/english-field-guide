/* The public address: the built page comes from the static files, and this
   answers /api/correct. */

import system from '../prompt/v1.md';
import { serve, type Env } from '../src/server/worker';

const prompt = { version: 'v1', system: system.trim() };

export default {
    fetch: (request: Request, env: Env) => serve(request, env, prompt),
};
