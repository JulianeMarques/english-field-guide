import { describe, expect, it } from 'vitest';
import { parseModelText } from '../src/core/parse';

describe('parseModelText', () => {
    it('reads plain JSON', () => {
        const result = parseModelText('{"status":"correct"}');
        expect(result).toMatchObject({ ok: true, source: 'whole' });
    });

    it('reads JSON inside a code fence', () => {
        const result = parseModelText('Here it is:\n```json\n{"status":"correct"}\n```\n');
        expect(result).toMatchObject({ ok: true, source: 'fence' });
    });

    it('reads JSON inside prose', () => {
        const result = parseModelText('Sure. {"status":"correct","errors":[]} That is all.');
        expect(result).toMatchObject({ ok: true, source: 'slice' });
    });

    it('reports an empty answer', () => {
        expect(parseModelText('   ')).toMatchObject({ ok: false, message: 'The response was empty.' });
    });

    it('reports text that is not JSON', () => {
        const result = parseModelText('The sentence looks fine to me.');
        expect(result.ok).toBe(false);
    });

    it('reports broken JSON without pretending', () => {
        const result = parseModelText('{"status": "correct",}');
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.message).toContain('does not parse');
    });
});
