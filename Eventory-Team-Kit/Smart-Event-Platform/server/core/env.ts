// Loads server/.env.local (git-ignored) into process.env once. The key never leaves the server.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const serverDir = join(dirname(fileURLToPath(import.meta.url)), '..');

export function loadEnv(): void {
  const file = join(serverDir, '.env.local');
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!match || line.trim().startsWith('#')) continue;
    const value = match[2].replace(/^["']|["']$/g, '');
    if (value && process.env[match[1]] === undefined) process.env[match[1]] = value;
  }
}

export function requireKey(): string {
  const key = process.env['NVIDIA_API_KEY'];
  if (!key) throw new Error('NVIDIA_API_KEY is missing. Put it in server/.env.local.');
  return key;
}

export const PORT = Number(process.env['AI_SERVER_PORT'] ?? 3100);
