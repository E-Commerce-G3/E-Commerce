// Eventory AI server. Run with `npm run ai-server` (or `npm run dev` for the server and ng serve together).
// Every file in server/features/ becomes POST /api/ai/<name>. The NVIDIA key stays here.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PORT, loadEnv, serverDir } from './core/env.ts';
import type { Feature, FeatureModule } from './core/feature.ts';

loadEnv();

const features = new Map<string, Feature>();

async function loadFeatures(): Promise<void> {
  const dir = join(serverDir, 'features');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts')).sort()) {
    try {
      const mod = (await import(pathToFileURL(join(dir, file)).href)) as FeatureModule;
      for (const feature of ([] as Feature[]).concat(mod.default ?? [])) {
        if (features.has(feature.name)) {
          console.error(`[ai] duplicate feature name "${feature.name}" in ${file}; skipped`);
          continue;
        }
        features.set(feature.name, feature);
      }
    } catch (error) {
      // One broken feature file must not take the others down.
      console.error(`[ai] could not load ${file}:`, (error as Error).message);
    }
  }
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > 12_000_000) {
        reject(Object.assign(new Error('The request is too large.'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('The request body is not valid JSON.'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname === '/api/ai/health') {
    return send(res, 200, {
      ok: true,
      keyLoaded: Boolean(process.env['NVIDIA_API_KEY']),
      features: [...features.values()].map((f) => ({ name: f.name, brief: f.brief })),
    });
  }
  const match = /^\/api\/ai\/([a-z0-9-]+)$/.exec(url.pathname);
  const feature = match ? features.get(match[1]) : undefined;
  if (!feature) return send(res, 404, { error: 'Unknown AI feature.' });
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
  const started = Date.now();
  try {
    const body = await readBody(req);
    const result = await feature.handle(body);
    console.log(`[ai] ${feature.name} ok in ${Date.now() - started} ms`);
    send(res, 200, result);
  } catch (error) {
    const status = Number((error as any)?.status) || 500;
    const message = status === 500 ? 'Something went wrong in the AI server. Try again.' : (error as Error).message;
    console.error(`[ai] ${feature.name} failed (${status}) after ${Date.now() - started} ms:`, (error as Error).message);
    send(res, status, { error: message });
  }
});

await loadFeatures();
server.listen(PORT, () => {
  console.log(`[ai] Eventory AI server on http://localhost:${PORT} with ${features.size} feature(s)`);
  if (!process.env['NVIDIA_API_KEY']) console.warn('[ai] NVIDIA_API_KEY is missing: put it in server/.env.local');
});
