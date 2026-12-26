import { describe, expect, it } from 'vitest';
import { SENTENCES } from '../eval/sentences';
import { CATEGORIES } from '../src/core/schema';
import { loadPrompt, PROMPT_VERSIONS } from '../src/prompt';

describe('the sentences', () => {
    it.each([
        ['tune', 27, 10, 3],
        ['final', 13, 5, 2],
    ])('%s has the planned mix', (split, ...mix) => {
        const size = (status: string) => SENTENCES.filter((item) => item.split === split && item.status === status).length;
        expect([size('error'), size('correct'), size('off_topic')]).toEqual(mix);
    });

    it('are unique, and use categories the schema knows', () => {
        expect(new Set(SENTENCES.map((item) => item.id)).size).toBe(60);
        expect(new Set(SENTENCES.map((item) => item.text)).size).toBe(60);
        for (const item of SENTENCES) {
            if (item.status !== 'error') continue;
            expect(item.accepted).not.toContain(item.text);
            expect(item.categories.length).toBeGreaterThan(0);
            for (const category of item.categories) expect(CATEGORIES).toContain(category);
        }
    });

    it('are not in any prompt', () => {
        const prompts = PROMPT_VERSIONS.map((version) => loadPrompt(version).system).join('\n');
        for (const item of SENTENCES) expect(prompts).not.toContain(item.text.replace(/[.?]$/, ''));
    });
});
