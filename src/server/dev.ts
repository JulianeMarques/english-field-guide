/* The dev server's answer to POST /api/correct: the local model behind the
   same handler a hosted function would use. */

import { loadPrompt } from '../prompt';
import { ollamaProvider } from '../providers/ollama';
import { handleCorrect } from './handle';

const provider = ollamaProvider();
const prompt = loadPrompt('v1');

export const answer = (body: string) => handleCorrect(body, { provider, prompt });
