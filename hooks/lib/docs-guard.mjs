// PreToolUse sur Write, Edit, MultiEdit : décisions (docs/adr/) et journal des problèmes.
import { existsSync, readFileSync } from 'node:fs';
import { resolve, relative, sep } from 'node:path';

const ADR = /^docs\/adr\/\d{4}-[^/]+\.md$/;
const PROBLEMS = 'atelier/docs/problemes.md';

/** Contenu du fichier après l'outil, ou null si on ne peut pas le calculer (l'outil échouera seul). */
export function contentAfter(tool, toolInput, current) {
  if (tool === 'Write') return toolInput.content ?? '';
  const edits = tool === 'MultiEdit' ? toolInput.edits ?? [] : [toolInput];
  let text = current;
  for (const e of edits) {
    if (typeof e.old_string !== 'string' || !text.includes(e.old_string)) return null;
    text = e.replace_all ? text.split(e.old_string).join(e.new_string) : text.replace(e.old_string, () => e.new_string);
  }
  return text;
}

function statusOf(text) {
  const front = text.match(/^---\n([\s\S]*?)\n---/);
  const line = front?.[1].split('\n').find((l) => /^status\s*:/.test(l));
  return line ? line.replace(/^status\s*:\s*/, '').replace(/\s+#.*$/, '').trim() : null;
}

function titleOf(text, path) {
  return text.match(/^# (.+)$/m)?.[1].trim() ?? path;
}

function onlyStatusChanged(before, after) {
  const a = before.split('\n');
  const b = after.split('\n');
  if (a.length !== b.length) return false;
  return a.every((line, i) => line === b[i] || (/^status\s*:/.test(line) && /^status\s*:/.test(b[i])));
}

/** Renvoie null (rien à dire) ou { decision: 'deny' | 'ask', reason }. */
export function decideDocs(input, ctx) {
  const filePath = input.tool_input?.file_path;
  if (!filePath) return null;
  const abs = resolve(ctx.projectDir, filePath);
  const rel = relative(ctx.projectDir, abs).split(sep).join('/');
  const isAdr = ADR.test(rel);
  if (!isAdr && rel !== PROBLEMS) return null;

  const exists = existsSync(abs);
  const before = exists ? readFileSync(abs, 'utf8') : '';
  const after = contentAfter(input.tool_name, input.tool_input, before);
  if (after === null) return null;

  if (rel === PROBLEMS) {
    if (!exists || after.startsWith(before.trimEnd())) return null;
    return { decision: 'deny', reason: 'problemes.md ne se modifie pas : on y ajoute seulement des entrées à la fin. Ajoute une nouvelle entrée au lieu de réécrire une ancienne.' };
  }

  const title = titleOf(after, rel);
  if (!exists) {
    return { decision: 'ask', reason: `Nouvelle décision : « ${title} » (${rel}, statut ${statusOf(after) ?? 'non précisé'}). Aucune décision n'entre sans toi : confirmer ?` };
  }
  const was = statusOf(before);
  const now = statusOf(after);
  if (was === 'accepted') {
    if (onlyStatusChanged(before, after) && /^superseded/.test(now ?? '')) return null;
    return { decision: 'deny', reason: `L'ADR « ${titleOf(before, rel)} » est acceptée : elle ne se modifie plus. Écris une nouvelle ADR qui la remplace et la cite, puis passe celle-ci à « superseded by ADR-NNNN ».` };
  }
  if (now === 'accepted') {
    return { decision: 'ask', reason: `Accepter la décision « ${title} » (${rel}) ? Une fois acceptée, elle ne se modifiera plus.` };
  }
  return null;
}
