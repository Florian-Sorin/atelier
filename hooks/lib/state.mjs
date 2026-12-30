// État d'une session, hors du projet : rien n'est écrit dans le dépôt.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

function file(sessionId) {
  const dir = join(tmpdir(), 'atelier-hooks');
  mkdirSync(dir, { recursive: true });
  return join(dir, `${String(sessionId ?? 'sans-session').replace(/[^\w-]/g, '_')}.json`);
}

export function readState(sessionId) {
  try { return JSON.parse(readFileSync(file(sessionId), 'utf8')); } catch { return {}; }
}

export function writeState(sessionId, state) {
  writeFileSync(file(sessionId), JSON.stringify(state));
}
