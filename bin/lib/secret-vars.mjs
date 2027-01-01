// Secrets utilisables mais illisibles (secretVars d'atelier.json) : la valeur vit dans pass, .envrc la charge,
// et le bac à sable de Claude Code la remplace par une fausse, sauf vers les sites prévus. Voir docs/SECURITE.md.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { child, planJsonMerge, readJson, readText } from './plan.mjs';

const BLOCK_START = '# >>> atelier : secrets (bloc géré par atelier.mjs secrets)';
const BLOCK_END = '# <<< atelier : secrets';

/** Une entrée par variable : une clé de signature S3 en donne deux, son identifiant et elle-même. */
export function expandVars(secretVars = []) {
  return secretVars.flatMap(({ name, hosts, accessKeyId }) => [...(accessKeyId ? [{ name: accessKeyId, hosts }] : []), { name, hosts }]);
}

const pairsOf = (secretVars = []) => secretVars
  .filter((v) => v.accessKeyId)
  .map((v) => ({ accessKeyIdVar: v.accessKeyId, secretAccessKeyVar: v.name }));

export const userSettingsFile = (env = process.env) => join(env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'settings.json');
export const passStore = (env = process.env) => env.PASSWORD_STORE_DIR || join(homedir(), '.password-store');
export const passEntry = (project, name) => `atelier/${project.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+/, '') || 'projet'}/${name}`;

/** Partie versionnée, sans valeur : sites joignables, proxy pour Node, et refus de démarrer sans bac à sable. */
export function mergeProjectSettings(settings, secretVars) {
  if (!secretVars?.length) return [];
  const changes = [];
  const sandbox = child(settings, 'sandbox');
  const network = child(sandbox, 'network');
  const domains = Array.isArray(network.allowedDomains) ? network.allowedDomains : [];
  const added = [...new Set(secretVars.flatMap((v) => v.hosts))].filter((h) => !domains.includes(h));
  if (added.length) {
    network.allowedDomains = [...domains, ...added];
    changes.push(`site(s) autorisé(s) : ${added.join(', ')}`);
  }
  // Sans bac à sable, les commandes verraient les vraies valeurs : mieux vaut ne pas démarrer.
  if (sandbox.failIfUnavailable === undefined) { sandbox.failIfUnavailable = true; changes.push('bac à sable obligatoire'); }
  const env = child(settings, 'env');
  // fetch de Node ignore le proxy du bac à sable sans ce réglage.
  if (env.NODE_USE_ENV_PROXY === undefined) { env.NODE_USE_ENV_PROXY = '1'; changes.push('proxy activé pour Node'); }
  return changes;
}

/** Partie personnelle : Claude Code n'accepte le masquage que dans les réglages utilisateur. */
function planUserSettings(dir, secretVars, env, warnings) {
  return planJsonMerge(dir, userSettingsFile(env), (settings) => {
    const changes = [];
    const sandbox = child(settings, 'sandbox');
    const network = child(sandbox, 'network');
    if (network.tlsTerminate === undefined) { network.tlsTerminate = {}; changes.push('remplacement dans les requêtes HTTPS activé'); }
    const credentials = child(sandbox, 'credentials');

    const list = Array.isArray(credentials.envVars) ? credentials.envVars : [];
    for (const { name, hosts } of expandVars(secretVars)) {
      const known = list.find((e) => e?.name === name);
      if (!known) {
        list.push({ name, mode: 'mask', injectHosts: [...hosts] });
        changes.push(`${name} masquée`);
      } else if (known.mode !== 'mask') {
        warnings.push(`${name} est déjà en mode « ${known.mode} » dans tes réglages : laissée telle quelle, l'app ne pourra pas s'en servir.`);
      } else {
        const current = Array.isArray(known.injectHosts) ? known.injectHosts : [];
        const added = hosts.filter((h) => !current.includes(h));
        if (added.length) { known.injectHosts = [...current, ...added]; changes.push(`${name} : ${added.join(', ')} en plus`); }
      }
    }
    credentials.envVars = list;

    const pairs = Array.isArray(credentials.awsPairs) ? credentials.awsPairs : [];
    for (const pair of pairsOf(secretVars)) {
      const same = pairs.some((p) => p?.accessKeyIdVar === pair.accessKeyIdVar && p?.secretAccessKeyVar === pair.secretAccessKeyVar);
      if (same) continue;
      const used = pairs.some((p) => [p?.accessKeyIdVar, p?.secretAccessKeyVar].some((v) => v === pair.accessKeyIdVar || v === pair.secretAccessKeyVar));
      if (used) { warnings.push(`${pair.secretAccessKeyVar} ou ${pair.accessKeyIdVar} fait déjà partie d'une autre paire dans tes réglages : à corriger à la main.`); continue; }
      pairs.push(pair);
      changes.push(`${pair.secretAccessKeyVar} signe avec ${pair.accessKeyIdVar}`);
    }
    if (pairs.length) credentials.awsPairs = pairs;
    return changes;
  });
}

function planEnvrc(dir, project, names) {
  const path = '.envrc';
  const file = resolve(dir, path);
  const current = readText(file);
  const block = [BLOCK_START, ...names.map((n) => `export ${n}="$(pass show '${passEntry(project, n)}')"`), BLOCK_END].join('\n');
  const start = current.indexOf(BLOCK_START);
  const end = current.indexOf(BLOCK_END, start);
  let content;
  if (start >= 0 && end > start) content = current.slice(0, start) + block + current.slice(end + BLOCK_END.length);
  else content = `${current}${!current || current.endsWith('\n') ? '' : '\n'}${block}\n`;
  if (content === current) return { path, kind: 'keep' };
  return { path, kind: existsSync(file) ? 'update' : 'create', content, note: 'commandes pass, sans aucune valeur' };
}

/** Calcule tout ce que la commande secrets ferait, sans rien écrire ni lire aucune valeur. */
export function planSecrets(dir, { project, secretVars, env = process.env }) {
  const warnings = [];
  const vars = expandVars(secretVars);
  const actions = [
    planJsonMerge(dir, '.claude/settings.json', (s) => mergeProjectSettings(s, secretVars)),
    planUserSettings(dir, secretVars, env, warnings),
    planEnvrc(dir, project, vars.map((v) => v.name)),
  ];
  for (const a of actions) if (a.kind === 'keep' && a.note) warnings.push(`${a.path} : ${a.note}`);
  // Les sites réellement autorisés après écriture, y compris ceux ajoutés par un autre projet.
  const user = actions[1].content ? JSON.parse(actions[1].content) : readJson(userSettingsFile(env));
  const masked = user?.sandbox?.credentials?.envVars ?? [];
  const entries = vars.map(({ name, hosts }) => {
    const entry = passEntry(project, name);
    return { name, entry, stored: existsSync(join(passStore(env), `${entry}.gpg`)), hosts: masked.find((e) => e?.name === name)?.injectHosts ?? hosts };
  });
  return { actions, entries, warnings };
}

/** Ce qui rendrait une vraie valeur visible de Claude, ou inutilisable par l'app. */
export function secretVarIssues(dir, secretVars, command, env = process.env) {
  const vars = expandVars(secretVars);
  if (!vars.length) return [];
  const issues = [];
  const project = readJson(resolve(dir, '.claude/settings.json')) ?? {};
  const local = readJson(resolve(dir, '.claude/settings.local.json')) ?? {};
  const user = readJson(userSettingsFile(env)) ?? {};
  const masked = new Map((user.sandbox?.credentials?.envVars ?? []).map((e) => [e?.name, e]));
  const list = (items) => items.map((v) => v.name).join(', ');

  const setup = vars.filter((v) => {
    const entry = masked.get(v.name);
    return !entry || (entry.mode === 'mask' && v.hosts.some((h) => !entry.injectHosts?.includes(h)));
  });
  if (setup.length) issues.push(`secret(s) à mettre en place (${list(setup)}) : lance toi-même dans un terminal, hors de Claude Code : ${command}`);
  const visible = vars.filter((v) => env[v.name] && !masked.has(v.name));
  if (visible.length) issues.push(`vraie valeur visible de Claude (${list(visible)}) : ferme cette session tant que la mise en place n'est pas faite`);
  const absent = vars.filter((v) => !env[v.name] && masked.has(v.name));
  if (absent.length) issues.push(`secret(s) non chargé(s) (${list(absent)}) : lance Claude Code depuis un terminal où direnv a chargé .envrc`);
  const excluded = [project, local, user].flatMap((s) => s.sandbox?.excludedCommands ?? []);
  if (excluded.length) issues.push(`commandes hors du bac à sable (${excluded.join(', ')}) : elles voient les vraies valeurs de ${list(vars)}`);
  return issues;
}
