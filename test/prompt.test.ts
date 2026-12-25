import { describe, expect, it } from 'vitest';
import { buildUserMessage, loadPrompt, PROMPT_VERSIONS } from '../src/prompt';

describe('prompts', () => {
    it('loads every version', () => {
        for (const version of PROMPT_VERSIONS) {
            const prompt = loadPrompt(version);
            expect(prompt.version).toBe(version);
            expect(prompt.system.length).toBeGreaterThan(200);
            expect(prompt.system).toContain('off_topic');
        }
    });

    it('builds the same user message for every version', () => {
        expect(buildUserMessage('I have 20 years.', 'pt-BR')).toBe(
            'Sentence: "I have 20 years."\nExplain in: Portuguese (pt-BR)',
        );
        expect(buildUserMessage('I have 20 years.', 'en')).toContain('Explain in: English');
    });
});
