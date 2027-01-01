#!/usr/bin/env node
// Point d'entrée des hooks d'Atelier : node hooks/run.mjs <événement>, entrée JSON sur stdin.
// Inactif dans un projet sans atelier.json. Une erreur interne laisse passer (le hook n'est pas un verrou).
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CONFIG_FILE, validate } from '../bin/lib/config.mjs';
import { decideBash } from './lib/bash-guard.mjs';
import { decideDocs } from './lib/docs-guard.mjs';
import { afterEdit, beforeStop, beforeCompact } from './lib/edits.mjs';
import { atSessionStart } from './lib/session.mjs';

export const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function loadContext(input) {
  const projectDir = resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
  const file = join(projectDir, CONFIG_FILE);
  if (!existsSync(file)) return null;
  let config = {};
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    if (!validate(parsed).length) config = parsed;
  } catch { /* SessionStart signale le fichier invalide */ }
  return { projectDir, config, pluginRoot: PLUGIN_ROOT };
}

const pre = (r) => r && { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: r.decision, permissionDecisionReason: r.reason } };
const context = (event, text) => text && { hookSpecificOutput: { hookEventName: event, additionalContext: text } };

/** Calcule la sortie JSON du hook, ou null pour ne rien dire. */
export function handle(event, input) {
  const ctx = loadContext(input);
  if (!ctx) return null;
  switch (event) {
    case 'session-start': return context('SessionStart', atSessionStart(input, ctx));
    case 'pre-bash': return pre(decideBash(input, ctx));
    case 'pre-write': return pre(decideDocs(input, ctx));
    case 'post-write': return context('PostToolUse', afterEdit(input, ctx));
    case 'stop': {
      const reason = beforeStop(input, ctx);
      return reason && { decision: 'block', reason };
    }
    case 'pre-compact': beforeCompact(input, ctx); return null;
    default: return null;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let input = {};
  try {
    input = JSON.parse(readFileSync(0, 'utf8') || '{}');
    const out = handle(process.argv[2], input);
    if (out) process.stdout.write(JSON.stringify(out));
  } catch (err) {
    process.stderr.write(`atelier (${process.argv[2]}) : ${err.message}\n`);
  }
  process.exit(0);
}
