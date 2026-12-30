// Découpe une commande shell en segments et en mots, en respectant les guillemets.
// Ce n'est pas un interpréteur complet : il repère ce qu'il ne sait pas lire (substitutions)
// pour que les garde-fous refusent au lieu de deviner.

const OPERATORS = ['&&', '||', ';;', ';', '|&', '|', '&', '\n'];

/**
 * Renvoie { segments: [{ words, redirect }], substitution }.
 * redirect : le segment contient > ou < hors guillemets.
 * substitution : $(…), `…` ou <(…) hors apostrophes.
 */
export function parse(command) {
  const segments = [];
  let words = [];
  let word = null;
  let redirect = false;
  let substitution = false;
  let quote = null;
  const pushWord = () => { if (word !== null) { words.push(word); word = null; } };
  const pushSegment = () => { pushWord(); if (words.length || redirect) segments.push({ words, redirect }); words = []; redirect = false; };

  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote === "'") {
      if (c === "'") quote = null; else word += c;
      continue;
    }
    if (quote === '"') {
      if (c === '"') quote = null;
      else if (c === '\\' && i + 1 < command.length) word += command[++i];
      else {
        if (c === '`' || (c === '$' && command[i + 1] === '(')) substitution = true;
        word += c;
      }
      continue;
    }
    if (c === "'" || c === '"') { quote = c; word ??= ''; continue; }
    if (c === '\\' && i + 1 < command.length) {
      if (command[i + 1] === '\n') { i++; continue; }
      word = (word ?? '') + command[++i];
      continue;
    }
    if (c === '`' || (c === '$' && command[i + 1] === '(') || ((c === '<' || c === '>') && command[i + 1] === '(')) substitution = true;
    const op = OPERATORS.find((o) => command.startsWith(o, i));
    if (op) { pushSegment(); i += op.length - 1; continue; }
    if (c === '>' || c === '<') {
      // 2>&1 est une redirection entre descripteurs, sans fichier.
      if (c === '>' && command[i + 1] === '&' && /\d/.test(command[i + 2] ?? '')) { if (/^\d+$/.test(word ?? '')) word = null; pushWord(); i += 2; continue; }
      pushWord(); redirect = true; continue;
    }
    if (c === ' ' || c === '\t') { pushWord(); continue; }
    word = (word ?? '') + c;
  }
  pushSegment();
  return { segments, substitution };
}

const WRAPPERS = new Set(['sudo', 'command', 'builtin', 'exec', 'nohup', 'time', 'nice', 'doas']);

/** Retire les préfixes qui ne changent pas la commande lancée (sudo, env X=1, time…). */
export function unwrap(words) {
  let w = [...words];
  for (;;) {
    if (!w.length) return w;
    if (WRAPPERS.has(w[0])) { w = w.slice(1); while (w[0]?.startsWith('-')) w = w.slice(1); continue; }
    if (w[0] === 'env') { w = w.slice(1); while (w[0] && (w[0].startsWith('-') || w[0].includes('='))) w = w.slice(1); continue; }
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0])) { w = w.slice(1); continue; }
    return w;
  }
}

/** Le script passé à bash -c, sh -c…, ou null. */
export function innerScript(words) {
  if (!['bash', 'sh', 'zsh', 'dash', 'ksh'].includes(basename(words[0] ?? ''))) return null;
  const i = words.findIndex((x, k) => k > 0 && /^-[a-z]*c[a-z]*$/.test(x));
  return i > 0 ? words[i + 1] ?? null : null;
}

export function basename(p) {
  return p.split('/').pop();
}
