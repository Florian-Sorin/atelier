import { spawnSync } from 'node:child_process';

/** Lance une commande d'atelier.json (sans enchaînement, vérifié par le schéma) dans le projet. */
export function runCommand(command, cwd, timeoutMs) {
  const r = spawnSync(command, { cwd, shell: true, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 });
  const output = `${r.stdout ?? ''}${r.stderr ?? ''}`.trimEnd();
  return { ok: r.status === 0, timedOut: r.error?.code === 'ETIMEDOUT', output };
}

export function tail(text, lines) {
  return text.split('\n').slice(-lines).join('\n');
}

/** Chemin entre apostrophes pour le shell. */
export function shellQuote(s) {
  return `'${s.replace(/'/g, `'\\''`)}'`;
}
