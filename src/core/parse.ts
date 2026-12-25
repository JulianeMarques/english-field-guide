/* Small models wrap JSON in prose and in code fences. This pulls the object out
   and reports, honestly, where it came from. */

export type ParseResult =
    | { ok: true; value: unknown; source: 'whole' | 'fence' | 'slice' }
    | { ok: false; message: string };

const FENCE = /```[ \t]*[a-zA-Z]*[ \t]*\r?\n?([\s\S]*?)```/g;

function attempt(text: string): { ok: true; value: unknown } | { ok: false; message: string } {
    try {
        return { ok: true, value: JSON.parse(text) };
    } catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : 'not valid JSON' };
    }
}

function sliceJson(text: string): string | null {
    const openers = ['{', '['];
    let start = -1;
    for (const opener of openers) {
        const index = text.indexOf(opener);
        if (index !== -1 && (start === -1 || index < start)) start = index;
    }
    if (start === -1) return null;
    const closer = text[start] === '{' ? '}' : ']';
    const end = text.lastIndexOf(closer);
    if (end <= start) return null;
    return text.slice(start, end + 1);
}

export function parseModelText(input: string): ParseResult {
    const text = input.trim();
    if (text === '') return { ok: false, message: 'The response was empty.' };

    const whole = attempt(text);
    if (whole.ok) return { ok: true, value: whole.value, source: 'whole' };

    let fenceError: string | null = null;
    for (const match of text.matchAll(FENCE)) {
        const body = (match[1] ?? '').trim();
        if (body === '') continue;
        const fenced = attempt(body);
        if (fenced.ok) return { ok: true, value: fenced.value, source: 'fence' };
        fenceError = fenceError ?? fenced.message;
    }

    const sliced = sliceJson(text);
    if (sliced) {
        const result = attempt(sliced);
        if (result.ok) return { ok: true, value: result.value, source: 'slice' };
        return { ok: false, message: `The JSON does not parse: ${result.message}` };
    }

    if (fenceError) return { ok: false, message: `The fenced block does not parse: ${fenceError}` };
    return { ok: false, message: `The text is not JSON: ${whole.message}` };
}
