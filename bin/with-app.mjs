#!/usr/bin/env node
// Lance l'app du projet le temps d'une vérification, puis l'arrête toujours.
//   node bin/with-app.mjs [--check <commande>] [--path <chemin>] [--check-timeout <s>] [--dir <projet>]
// Sans --check, vérifie seulement que readyUrl (ou readyUrl + --path) répond sans erreur serveur.
// --check prend une clé de commands d'atelier.json (ex. e2e), jamais une commande libre.
// Codes de sortie : 0 vérification réussie, 1 vérification échouée, 2 app pas prête à temps, 3 configuration.
import { spawn } from 'node:child_process';
import { openSync, closeSync, readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { loadConfig, ConfigError, COMMAND_KEYS } from './lib/config.mjs';

export const EXIT = { ok: 0, checkFailed: 1, notReady: 2, config: 3 };
const POLL_MS = 500;
const STOP_GRACE_MS = 5000;
const LOG_TAIL_LINES = 20;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** true si l'URL répond, quel que soit le code HTTP en dessous de 500. */
async function responds(url, timeoutMs = 2000) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), redirect: 'manual' });
    await res.body?.cancel();
    return res.status < 500;
  } catch {
    return false;
  }
}

function startGroup(command, cwd, logFile, env) {
  const out = openSync(logFile, 'a');
  const child = spawn(command, {
    cwd,
    shell: true,
    detached: process.platform !== 'win32',
    stdio: ['ignore', out, out],
    env,
    windowsHide: true,
  });
  closeSync(out);
  return child;
}

function exited(child) {
  return child.exitCode !== null || child.signalCode !== null;
}

/** Arrête le processus et tout ce qu'il a lancé (groupe de processus). */
async function stopGroup(child) {
  if (!child || exited(child)) return;
  const kill = (signal) => {
    try {
      if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      else process.kill(-child.pid, signal);
    } catch { /* déjà arrêté */ }
  };
  kill('SIGTERM');
  const deadline = Date.now() + STOP_GRACE_MS;
  while (!exited(child) && Date.now() < deadline) await sleep(100);
  // Le groupe peut survivre au shell : on termine le travail sans condition.
  kill('SIGKILL');
}

function tail(file) {
  try {
    return readFileSync(file, 'utf8').trimEnd().split('\n').slice(-LOG_TAIL_LINES).join('\n');
  } catch {
    return '';
  }
}

function runCheck(command, cwd, env, timeoutMs) {
  return new Promise((resolveCheck) => {
    const child = spawn(command, { cwd, shell: true, stdio: 'inherit', env, detached: process.platform !== 'win32' });
    let timedOut = false;
    const timer = setTimeout(async () => { timedOut = true; await stopGroup(child); }, timeoutMs);
    child.on('exit', (code) => { clearTimeout(timer); resolveCheck({ code, timedOut }); });
    child.on('error', () => { clearTimeout(timer); resolveCheck({ code: 127, timedOut }); });
  });
}

/**
 * Démarre l'app, attend readyUrl, lance la vérification, arrête l'app.
 * Renvoie { code, message }. N'appelle jamais process.exit, pour être testable.
 */
export async function withApp({ dir, check = null, path = '', checkTimeoutSeconds = 600, log = console.error }) {
  let config;
  try {
    config = loadConfig(dir);
  } catch (err) {
    if (err instanceof ConfigError) return { code: EXIT.config, message: err.message };
    throw err;
  }
  if (!config.app) return { code: EXIT.config, message: 'atelier.json n\'a pas de bloc app : rien à lancer.' };
  let checkCommand = null;
  if (check) {
    if (!COMMAND_KEYS.includes(check)) return { code: EXIT.config, message: `--check attend une clé de commands (${COMMAND_KEYS.join(', ')}).` };
    checkCommand = config.commands[check];
    if (!checkCommand) return { code: EXIT.config, message: `commands.${check} n'est pas renseignée dans atelier.json.` };
  }
  if (path && !path.startsWith('/')) return { code: EXIT.config, message: '--path doit commencer par /' };

  const { run, readyUrl } = config.app;
  const timeoutSeconds = config.app.timeoutSeconds ?? 60;
  const probeUrl = new URL(path || '/', readyUrl).href;

  // Une app déjà lancée sur ce port fausserait la vérification.
  if (await responds(readyUrl, 1000)) {
    return { code: EXIT.notReady, message: `${readyUrl} répond déjà avant le lancement : arrête l'app en cours ou change de port.` };
  }

  const workDir = mkdtempSync(join(tmpdir(), 'atelier-app-'));
  const logFile = join(workDir, 'app.log');
  const env = { ...process.env, ATELIER_APP_URL: readyUrl };
  let child = null;
  const onSignal = async () => { await stopGroup(child); process.exit(130); };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);

  try {
    log(`with-app : lancement de « ${run} », attente de ${readyUrl} (${timeoutSeconds} s max)`);
    child = startGroup(run, dir, logFile, env);
    const deadline = Date.now() + timeoutSeconds * 1000;
    let ready = false;
    while (Date.now() < deadline) {
      if (exited(child)) {
        return { code: EXIT.notReady, message: `L'app s'est arrêtée avant d'être prête (code ${child.exitCode ?? child.signalCode}).\n${tail(logFile)}` };
      }
      if (await responds(readyUrl)) { ready = true; break; }
      await sleep(POLL_MS);
    }
    if (!ready) return { code: EXIT.notReady, message: `${readyUrl} ne répond pas après ${timeoutSeconds} s.\n${tail(logFile)}` };

    if (!checkCommand) {
      const ok = await responds(probeUrl, 10000);
      return ok
        ? { code: EXIT.ok, message: `${probeUrl} répond.` }
        : { code: EXIT.checkFailed, message: `${probeUrl} renvoie une erreur serveur ou ne répond pas.\n${tail(logFile)}` };
    }
    log(`with-app : app prête, lancement de « ${checkCommand} »`);
    const { code, timedOut } = await runCheck(checkCommand, dir, env, checkTimeoutSeconds * 1000);
    if (timedOut) return { code: EXIT.checkFailed, message: `« ${checkCommand} » dépasse ${checkTimeoutSeconds} s : arrêtée.` };
    return code === 0
      ? { code: EXIT.ok, message: `« ${checkCommand} » réussie.` }
      : { code: EXIT.checkFailed, message: `« ${checkCommand} » a échoué (code ${code}).` };
  } finally {
    await stopGroup(child);
    process.removeListener('SIGINT', onSignal);
    process.removeListener('SIGTERM', onSignal);
    rmSync(workDir, { recursive: true, force: true });
  }
}

function parseArgs(argv) {
  const args = { dir: process.cwd() };
  for (let i = 0; i < argv.length; i++) {
    const value = () => {
      if (argv[i + 1] === undefined) throw new ConfigError(`${argv[i]} attend une valeur`);
      return argv[++i];
    };
    if (argv[i] === '--check') args.check = value();
    else if (argv[i] === '--path') args.path = value();
    else if (argv[i] === '--dir') args.dir = resolve(value());
    else if (argv[i] === '--check-timeout') {
      args.checkTimeoutSeconds = Number(value());
      if (!(args.checkTimeoutSeconds > 0)) throw new ConfigError('--check-timeout attend un nombre de secondes');
    } else throw new ConfigError(`option inconnue : ${argv[i]}`);
  }
  return args;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exit(EXIT.config);
  }
  const { code, message } = await withApp(args);
  console.log(message);
  process.exit(code);
}
