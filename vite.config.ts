import type { IncomingMessage } from 'node:http';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const MAX_BODY = 4_000;

async function readBody(request: IncomingMessage): Promise<string> {
    let body = '';
    for await (const chunk of request.setEncoding('utf8')) {
        body += chunk;
        if (body.length > MAX_BODY) return '';
    }
    return body;
}

/* The model runs behind the dev server, never in the browser. */
function correctionApi(): Plugin {
    return {
        name: 'correction-api',
        configureServer(server) {
            server.middlewares.use('/api/correct', async (request, response) => {
                if (request.method !== 'POST') {
                    response.writeHead(405).end();
                    return;
                }
                const { answer } = (await server.ssrLoadModule('/src/server/dev.ts')) as typeof import('./src/server/dev');
                const { status, reply } = await answer(await readBody(request));
                response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(reply));
            });
        },
    };
}

export default defineConfig({ plugins: [react(), correctionApi()] });
