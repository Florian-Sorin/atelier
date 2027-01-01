// PostToolUse (formatage), Stop (tests rapides) et PreCompact (instantané dans l'index).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, relative, sep, extname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { readState, writeState } from './state.mjs';
import { runCommand, tail, shellQuote } from './run-command.mjs';

const FORMAT_TIMEOUT_MS = 20_000;
const TEST_TIMEOUT_MS = 150_000;
const INDEX_MAX_LINES = 50;

function projectPath(ctx, filePath) {
  const abs = resolve(ctx.projectDir, filePath);
  const rel = relative(ctx.projectDir, abs);
  if (rel.startsWith('..') || rel === '') return null;
  return { abs, rel: rel.split(sep).join('/') };
}

/** La doc ne relance pas les tests. */
function isCode(rel) {
  return !/^(atelier|docs|\.scratch|\.claude)\//.test(rel) && !/\.(md|txt)$/i.test(rel) && rel !== 'GLOSSARY.md';
}

export function afterEdit(input, ctx) {
  const target = projectPath(ctx, input.tool_input?.file_path ?? '');
  if (!target || target.rel.startsWith('.git/')) return null;
  const state = readState(input.session_id);
  if (isCode(target.rel)) state.dirty = true;
  let message = null;
  const format = ctx.config.commands?.format;
  if (format && existsSync(target.abs)) {
    const r = runCommand(format.replaceAll('{file}', shellQuote(target.abs)), ctx.projectDir, FORMAT_TIMEOUT_MS, ctx.config.secretVars);
    const ext = extname(target.rel) || target.rel;
    state.formatFailed ??= [];
    if (!r.ok && !state.formatFailed.includes(ext)) {
      state.formatFailed.push(ext);
      message = `Formatage en échec sur ${target.rel} (${format}) :\n${tail(r.output, 5)}\nSi ce type de fichier n'est pas fait pour ce formateur, ignore ce message : il ne reviendra pas pour les fichiers ${ext}.`;
    }
  }
  writeState(input.session_id, state);
  return message;
}

export function beforeStop(input, ctx) {
  if (input.stop_hook_active) return null;
  const state = readState(input.session_id);
  if (!state.dirty) return null;
  const command = ctx.config.commands?.testFast ?? ctx.config.commands?.test;
  if (!command) return null;
  const r = runCommand(command, ctx.projectDir, TEST_TIMEOUT_MS, ctx.config.secretVars);
  state.lastTest = { ok: r.ok, command, at: new Date().toISOString() };
  if (r.ok) state.dirty = false;
  writeState(input.session_id, state);
  if (r.ok) return null;
  const why = r.timedOut ? `dépassent ${TEST_TIMEOUT_MS / 1000} s` : 'échouent';
  return `Le code a changé et les tests rapides ${why} (${command}) :\n${tail(r.output, 15)}\nCorrige avant de rendre la main, ou explique à l'utilisateur pourquoi c'est attendu.`;
}

function changedFiles(dir) {
  try {
    const out = execFileSync('git', ['status', '--porcelain'], { cwd: dir, encoding: 'utf8', timeout: 5000 });
    return out.split('\n').filter(Boolean).map((l) => l.slice(3));
  } catch {
    return null;
  }
}

/** Remplace la section « Instantané » de l'index, en restant sous 50 lignes. */
export function beforeCompact(input, ctx, now = new Date()) {
  const index = resolve(ctx.projectDir, 'atelier/INDEX.md');
  if (!existsSync(index)) return;
  const state = readState(input.session_id);
  const files = changedFiles(ctx.projectDir);
  const lines = ['## Instantané', '', `<!-- Écrit par Atelier avant la compaction du ${now.toISOString().slice(0, 16).replace('T', ' ')} UTC. Remplacé à chaque fois. -->`];
  if (files) lines.push(`- Fichiers modifiés : ${files.length ? files.slice(0, 8).join(', ') + (files.length > 8 ? ` (+${files.length - 8})` : '') : 'aucun'}`);
  lines.push(state.lastTest
    ? `- Derniers tests rapides : ${state.lastTest.ok ? 'verts' : 'en échec'} (${state.lastTest.command})`
    : '- Derniers tests rapides : pas lancés dans cette session');
  const text = readFileSync(index, 'utf8');
  const without = text.replace(/\n*## Instantané\n[\s\S]*?(?=\n## |$)/, '').trimEnd();
  const next = `${without}\n\n${lines.join('\n')}\n`;
  if (next.trimEnd().split('\n').length > INDEX_MAX_LINES) return;
  writeFileSync(index, next);
}
