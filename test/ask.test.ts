import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { askWithin } from '../src/ui/ask';

afterEach(() => vi.unstubAllGlobals());

/* The page asks its own address, so the path gets one here. */
async function answering(delay: number, patience: number) {
    const server = createServer((_request, response) => {
        setTimeout(() => response.end('{"ok":false,"reason":"no_valid_answer"}'), delay);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const real = fetch;
    vi.stubGlobal('fetch', (path: string, init: RequestInit) => real(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, init));
    const reply = await askWithin(patience)('Bees fly.', 'en');
    server.closeAllConnections();
    server.close();
    return reply;
}

describe('asking for a correction', () => {
    it('passes the reply on', async () => {
        expect(await answering(0, 5_000)).toEqual({ ok: false, reason: 'no_valid_answer' });
    });

    it('stops waiting for a slow answer', async () => {
        expect(await answering(2_000, 50)).toEqual({ ok: false, reason: 'slow' });
    });

    it('says when nothing answers', async () => {
        vi.stubGlobal('fetch', () => Promise.reject(new TypeError('fetch failed')));
        expect(await askWithin(1_000)('Bees fly.', 'en')).toEqual({ ok: false, reason: 'unavailable' });
    });
});
