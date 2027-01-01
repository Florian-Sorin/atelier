// Outils communs aux plans d'installation : lire, compléter et décrire un fichier sans l'écrire.
// Une action : { path, kind: 'create' | 'update' | 'keep', content?, note? }. path est relatif au projet, ou absolu.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function readJson(file) {
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return null; }
}
export function readText(file) {
  try { return readFileSync(file, 'utf8'); } catch { return ''; }
}

export const isPlainObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Renvoie obj[key], après l'avoir remplacé par un objet vide s'il n'en est pas un. */
export function child(obj, key) {
  if (!isPlainObject(obj[key])) obj[key] = {};
  return obj[key];
}

/** Complète un fichier JSON. merge modifie la copie reçue et renvoie la liste des changements. */
export function planJsonMerge(dir, path, merge) {
  const file = resolve(dir, path);
  let current = {};
  if (existsSync(file)) {
    current = readJson(file);
    if (!isPlainObject(current)) return { path, kind: 'keep', note: 'JSON illisible, laissé tel quel : à corriger à la main' };
  }
  const next = structuredClone(current);
  const changes = merge(next);
  if (!changes.length) return { path, kind: 'keep' };
  return { path, kind: existsSync(file) ? 'update' : 'create', content: JSON.stringify(next, null, 2) + '\n', note: changes.join(', ') };
}
