// Motifs de fichiers secrets (syntaxe gitignore simplifiée) : règles Read et fichiers existants.
import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SKIP_DIRS = new Set(['.git', 'node_modules', '.venv', 'venv', '__pycache__', 'target', 'dist', 'build', '.next', '.cache']);
const MAX_DEPTH = 8;

/** Convertit un motif en expression régulière sur un chemin relatif en « / ». */
export function patternToRegExp(pattern) {
  let p = pattern.replace(/^\.\//, '').replace(/\/$/, '');
  // Sans « / », le motif vaut à toute profondeur, comme dans gitignore.
  const anchored = p.includes('/');
  let out = '';
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === '*' && p[i + 1] === '*') {
      if (p[i + 2] === '/') { out += '(?:.*/)?'; i += 2; } else { out += '.*'; i += 1; }
    } else if (c === '*') out += '[^/]*';
    else if (c === '?') out += '[^/]';
    else out += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  // Un motif qui désigne un dossier couvre aussi ce qu'il contient.
  return new RegExp(`^${anchored ? '' : '(?:.*/)?'}${out}(?:/.*)?$`);
}

/** Règle permissions.deny pour l'outil Read, ancrée à la racine du projet. */
export function readDenyRule(pattern) {
  const p = pattern.replace(/^\.\//, '');
  return p.includes('/') ? `Read(./${p})` : `Read(**/${p})`;
}

/** Liste les fichiers existants (chemins relatifs) qui correspondent à l'un des motifs. */
export function findSecretFiles(root, patterns) {
  const regexps = patterns.map(patternToRegExp);
  const found = [];
  const walk = (dir, depth) => {
    if (depth > MAX_DEPTH) return;
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const abs = join(dir, entry.name);
      const rel = relative(root, abs).split(sep).join('/');
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue;
        walk(abs, depth + 1);
      } else if (entry.isFile() && regexps.some((re) => re.test(rel))) {
        found.push(rel);
      }
    }
  };
  walk(root, 0);
  return found.sort();
}
