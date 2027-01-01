// PreToolUse sur Bash : rôle des agents, commandes irréversibles, nouvelles dépendances.
import { resolve, relative, isAbsolute } from 'node:path';
import { homedir } from 'node:os';
import { parse, unwrap, innerScript, basename } from './shell.mjs';

const GIT_READ = new Set(['diff', 'log', 'show', 'status', 'merge-base', 'rev-parse', 'ls-files', 'blame']);
const GIT_FORBIDDEN_ARG = /^(--output|--ext-diff|--textconv|-c$|--exec|--upload-pack|--config)/;

/** Nom court de l'agent : « atelier:qualite » donne « qualite ». */
export function roleOf(agentType) {
  if (!agentType) return null;
  const [plugin, name] = agentType.includes(':') ? agentType.split(':') : ['atelier', agentType];
  return plugin === 'atelier' && ['qualite', 'besoin'].includes(name) ? name : null;
}

function isGitRead(words) {
  if (basename(words[0]) !== 'git' || !GIT_READ.has(words[1])) return false;
  return !words.slice(1).some((w) => GIT_FORBIDDEN_ARG.test(w));
}

function isWithApp(words, pluginRoot) {
  if (words[0] !== 'node' || !words[1]) return false;
  if (resolve(words[1]) !== resolve(pluginRoot, 'bin/with-app.mjs')) return false;
  const rest = words.slice(2);
  for (let i = 0; i < rest.length; i += 2) {
    const [flag, value] = [rest[i], rest[i + 1]];
    if (value === undefined) return false;
    if (flag === '--check' && /^[A-Za-z][A-Za-z0-9]*$/.test(value)) continue;
    if (flag === '--path' && /^\/[^\s]*$/.test(value)) continue;
    if (flag === '--check-timeout' && /^\d+$/.test(value)) continue;
    return false;
  }
  return true;
}

/** Commandes qu'un rôle peut lancer, d'après atelier.json. */
export function allowedFor(role, config) {
  const c = config?.commands ?? {};
  const keys = role === 'besoin' ? ['test', 'testFast', 'e2e'] : ['test', 'testFast', 'lint'];
  return keys.map((k) => c[k]).filter(Boolean).map((s) => s.trim());
}

function roleDecision(role, command, parsed, ctx) {
  const allowed = allowedFor(role, ctx.config);
  const list = [...allowed, 'git diff|log|show|status… (lecture)', ...(role === 'besoin' ? ['node <atelier>/bin/with-app.mjs --check <clé> | --path /…'] : [])];
  const refuse = (why) => ({ decision: 'deny', reason: `Agent ${role} : ${why}. Commandes permises : ${list.join(' · ')}. Si une vérification demande autre chose, note-la dans « Non vérifié ».` });
  if (parsed.substitution) return refuse('substitution de commande interdite');
  if (parsed.segments.length !== 1) return refuse('une seule commande à la fois, sans ; && || | &');
  const seg = parsed.segments[0];
  if (seg.redirect) return refuse('redirection vers un fichier interdite');
  const words = seg.words;
  if (allowed.includes(command.trim()) || allowed.includes(words.join(' '))) return null;
  if (isGitRead(words)) return null;
  if (role === 'besoin' && isWithApp(words, ctx.pluginRoot)) return null;
  return refuse(`« ${command.trim().slice(0, 80)} » n'est pas prévue pour ce rôle`);
}

// ---------- Commandes irréversibles ----------

function rmTargetsOutside(words, ctx) {
  const args = words.slice(1);
  let recursive = false;
  let force = false;
  const targets = [];
  let endOfFlags = false;
  for (const a of args) {
    if (!endOfFlags && a === '--') { endOfFlags = true; continue; }
    if (!endOfFlags && a.startsWith('--')) {
      if (a === '--recursive') recursive = true;
      if (a === '--force') force = true;
      continue;
    }
    if (!endOfFlags && a.startsWith('-') && a.length > 1) {
      if (/[rR]/.test(a)) recursive = true;
      if (/f/.test(a)) force = true;
      continue;
    }
    targets.push(a);
  }
  if (!recursive || !force) return null;
  const project = resolve(ctx.projectDir);
  const bad = targets.filter((t) => {
    if (/[$`]/.test(t) || t.startsWith('~')) return true;
    const abs = resolve(ctx.cwd ?? project, t);
    const rel = relative(project, abs);
    return rel === '' || rel.startsWith('..') || isAbsolute(rel) || abs === homedir();
  });
  return bad.length ? bad : null;
}

function dangerOf(words, ctx) {
  const w = unwrap(words);
  const cmd = basename(w[0] ?? '');
  if (cmd === 'rm') {
    const bad = rmTargetsOutside(w, ctx);
    if (bad) return { decision: 'deny', reason: `rm -rf hors du projet refusé (${bad.join(', ')}). Supprime seulement des chemins du projet, nommés explicitement.` };
  }
  if (cmd === 'git') {
    const sub = w.find((x, i) => i > 0 && !x.startsWith('-'));
    if (sub === 'reset' && w.includes('--hard')) {
      return { decision: 'deny', reason: 'git reset --hard refusé : il efface le travail non commité. Utilise git stash, ou demande à l\'utilisateur de le faire lui-même.' };
    }
    if (sub === 'push') {
      if (w.some((x) => x === '--force' || x === '--mirror' || /^-[a-zA-Z]*f[a-zA-Z]*$/.test(x) || (/^\+/.test(x) && x.length > 1))) {
        return { decision: 'deny', reason: 'git push --force refusé : il réécrit l\'historique partagé. Pousse normalement, ou demande à l\'utilisateur.' };
      }
      if (w.some((x) => x.startsWith('--force-with-lease') || x.startsWith('--force-if-includes'))) {
        return { decision: 'ask', reason: 'Push forcé (avec garde) : il réécrit l\'historique distant. Confirmer ?' };
      }
    }
  }
  return null;
}

// ---------- Nouvelles dépendances ----------

const ADD_RULES = [
  { bins: ['npm', 'pnpm', 'yarn', 'bun'], subs: ['add', 'i', 'install', 'in', 'isntall'], needsArg: true },
  { bins: ['pip', 'pip3', 'pipx'], subs: ['install'], needsArg: true, ok: (args) => args.every((a) => ['-r', '--requirement', '-e', '--editable', '.', '-U', '--upgrade'].includes(a) || /requirements.*\.txt$/.test(a)) },
  { bins: ['uv'], subs: ['add'], needsArg: true },
  { bins: ['poetry'], subs: ['add'], needsArg: true },
  { bins: ['pipenv'], subs: ['install'], needsArg: true },
  { bins: ['cargo'], subs: ['add', 'install'], needsArg: true },
  { bins: ['go'], subs: ['get', 'install'], needsArg: true },
  { bins: ['gem'], subs: ['install'], needsArg: true },
  { bins: ['bundle'], subs: ['add'], needsArg: true },
  { bins: ['composer'], subs: ['require'], needsArg: true },
  { bins: ['brew', 'apt', 'apt-get', 'dnf', 'pacman'], subs: ['install', '-S'], needsArg: true },
];

function dependencyOf(words) {
  let w = unwrap(words);
  if (basename(w[0] ?? '').startsWith('python') && w[1] === '-m') w = w.slice(2);
  if (w[0] === 'uv' && w[1] === 'pip') w = ['pip', ...w.slice(2)];
  if (w[0] === 'dotnet' && w[1] === 'add' && w.includes('package')) return w.join(' ');
  const bin = basename(w[0] ?? '');
  const rule = ADD_RULES.find((r) => r.bins.includes(bin));
  if (!rule) return null;
  const subIndex = w.findIndex((x, i) => i > 0 && !x.startsWith('-'));
  if (subIndex < 0 || !rule.subs.includes(w[subIndex])) return null;
  const args = w.slice(subIndex + 1).filter((a) => !/^--?(save|save-dev|dev|D|S|E|exact|global|g|frozen-lockfile|ci|no-.*|quiet|q|yes|y)$/.test(a));
  if (rule.needsArg && !args.some((a) => !a.startsWith('-'))) return null;
  if (rule.ok?.(args)) return null;
  return w.join(' ');
}

// ---------- Décision ----------

function walk(command, visit, depth = 0) {
  const parsed = parse(command);
  for (const seg of parsed.segments) {
    const found = visit(seg.words);
    if (found) return found;
    const inner = depth < 3 ? innerScript(unwrap(seg.words)) : null;
    if (inner) {
      const r = walk(inner, visit, depth + 1);
      if (r) return r;
    }
  }
  return null;
}

const RISKY_WORDS = /\b(rm|reset|push|eval)\b/;

/**
 * input : entrée du hook PreToolUse (tool_input.command, agent_type, cwd).
 * ctx : { projectDir, config, pluginRoot }.
 * Renvoie null (rien à dire) ou { decision: 'deny' | 'ask', reason }.
 */
export function decideBash(input, ctx) {
  const command = input.tool_input?.command ?? '';
  const parsed = parse(command);
  const local = { ...ctx, cwd: input.cwd ?? ctx.projectDir };

  const role = roleOf(input.agent_type);
  if (role) {
    const r = roleDecision(role, command, parsed, local);
    if (r) return r;
  }
  if (parsed.substitution && RISKY_WORDS.test(command)) {
    return { decision: 'deny', reason: 'Commande avec substitution ($(…) ou `…`) et rm, reset, push ou eval : le garde-fou ne sait pas la lire. Écris-la sans substitution.' };
  }
  if (/\beval\b/.test(command) && parsed.segments.some((s) => unwrap(s.words)[0] === 'eval')) {
    return { decision: 'deny', reason: 'eval refusé : le garde-fou ne sait pas lire la commande produite. Écris-la directement.' };
  }
  const danger = walk(command, (words) => dangerOf(words, local));
  if (danger) return danger;

  const configured = Object.values(ctx.config?.commands ?? {}).filter(Boolean).map((c) => c.trim());
  if (configured.includes(command.trim())) return null;
  const dep = walk(command, dependencyOf);
  if (dep) {
    return { decision: 'ask', reason: `Nouvelle dépendance ou installation : « ${dep.slice(0, 80)} ». Vérifie qu'elle est nécessaire (règle Code minimal) et, si elle peut coûter, compare-la à la stratégie de coût (skill cout-minimal). Confirmer ?` };
  }
  return null;
}
