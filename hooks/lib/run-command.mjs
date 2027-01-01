import { spawnSync } from 'node:child_process';
import { expandVars } from '../../bin/lib/secret-vars.mjs';

/**
 * Lance une commande d'atelier.json (sans enchaînement, vérifié par le schéma) dans le projet.
 * Un hook tourne hors du bac à sable et Claude lit sa sortie : les secrets sont retirés de l'environnement.
 */
export function runCommand(command, cwd, timeoutMs, secretVars) {
  const env = { ...process.env };
  for (const { name } of expandVars(secretVars)) delete env[name];
  const r = spawnSync(command, { cwd, env, shell: true, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 });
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
