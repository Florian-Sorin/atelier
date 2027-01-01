#!/usr/bin/env node
// Atelier : installation sur un projet et état rapide, sans dépendance.
//   node bin/atelier.mjs init [--dry-run] [--dir <projet>]
//   node bin/atelier.mjs status [--dir <projet>]
//   node bin/atelier.mjs secrets [--dry-run] [--dir <projet>]   (à lancer soi-même, dans un terminal)
// init ne remplace jamais un fichier existant : il crée ce qui manque et complète les réglages.
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, basename, resolve, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { CONFIG_FILE, DEFAULT_SECRETS, DEFAULT_LANGUAGE, validate, loadConfig, ConfigError } from './lib/config.mjs';
import { readDenyRule, findSecretFiles } from './lib/secrets.mjs';
import { isPlainObject, planJsonMerge, readJson, readText } from './lib/plan.mjs';
import { mergeProjectSettings, passStore, planSecrets, secretVarIssues } from './lib/secret-vars.mjs';

const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATES = join(PLUGIN_ROOT, 'templates');
const INDEX_MAX_LINES = 50;
// Style natif de Claude Code : le résultat d'abord, sans préambule ni récapitulatif.
const DEFAULT_OUTPUT_STYLE = 'Concise';
const SECRETS_COMMAND = `node "${join(PLUGIN_ROOT, 'bin/atelier.mjs')}" secrets`;

// ---------- Détection de la stack ----------

const WEB_DEPS = ['react', 'vue', 'svelte', 'next', 'nuxt', 'vite', 'astro', '@angular/core', 'solid-js', 'preact', '@sveltejs/kit', '@remix-run/react'];

function detectNode(dir) {
  const pkg = readJson(join(dir, 'package.json'));
  if (!pkg) return null;
  const scripts = pkg.scripts ?? {};
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const pm = existsSync(join(dir, 'pnpm-lock.yaml')) ? 'pnpm'
    : existsSync(join(dir, 'yarn.lock')) ? 'yarn'
    : existsSync(join(dir, 'bun.lockb')) || existsSync(join(dir, 'bun.lock')) ? 'bun'
    : 'npm';
  const run = (name) => (pm === 'npm' ? `npm run ${name}` : `${pm} run ${name}`);
  const exec = pm === 'npm' ? 'npx' : pm === 'bun' ? 'bunx' : `${pm} exec`;
  const hasTest = scripts.test && !/no test specified/.test(scripts.test);

  const commands = {
    test: hasTest ? `${pm} test` : null,
    testFast: scripts['test:unit'] ? run('test:unit') : null,
    lint: scripts.lint ? run('lint') : null,
    format: deps.prettier ? `${exec} prettier --write {file}` : deps['@biomejs/biome'] ? `${exec} biome format --write {file}` : null,
    build: scripts.build ? run('build') : null,
    perf: null,
    audit: pm === 'npm' ? 'npm audit --omit=dev' : pm === 'pnpm' ? 'pnpm audit --prod' : null,
    e2e: scripts['test:e2e'] ? run('test:e2e') : deps['@playwright/test'] ? `${exec} playwright test` : null,
  };
  const web = WEB_DEPS.some((d) => d in deps) || existsSync(join(dir, 'index.html'));
  let app;
  const devScript = scripts.dev ? 'dev' : scripts.start ? 'start' : null;
  if (devScript) {
    const port = deps.vite || deps['@sveltejs/kit'] ? 5173 : deps.astro ? 4321 : 3000;
    app = { run: run(devScript), readyUrl: `http://localhost:${port}`, timeoutSeconds: 60 };
  }
  return { stack: `Node (${pm})`, profile: web ? 'web' : 'generic', commands, app };
}

function detectPython(dir) {
  const pyproject = readText(join(dir, 'pyproject.toml'));
  const reqs = readText(join(dir, 'requirements.txt')) + readText(join(dir, 'requirements-dev.txt'));
  if (!pyproject && !reqs && !existsSync(join(dir, 'setup.py'))) return null;
  const all = pyproject + reqs;
  const uv = existsSync(join(dir, 'uv.lock'));
  const prefix = uv ? 'uv run ' : '';
  const ruff = /\bruff\b/.test(all);
  return {
    stack: uv ? 'Python (uv)' : 'Python',
    profile: /\b(django|flask|fastapi)\b/i.test(all) ? 'web' : 'generic',
    commands: {
      test: /\bpytest\b/.test(all) ? `${prefix}pytest` : `${prefix}python -m unittest`,
      lint: ruff ? `${prefix}ruff check .` : null,
      format: ruff ? `${prefix}ruff format {file}` : /\bblack\b/.test(all) ? `${prefix}black {file}` : null,
      audit: /\bpip-audit\b/.test(all) ? `${prefix}pip-audit` : null,
    },
  };
}

function detectRust(dir) {
  if (!existsSync(join(dir, 'Cargo.toml'))) return null;
  return {
    stack: 'Rust',
    profile: 'generic',
    commands: { test: 'cargo test', lint: 'cargo clippy -- -D warnings', format: 'rustfmt {file}', build: 'cargo build --release' },
  };
}

function detectGo(dir) {
  if (!existsSync(join(dir, 'go.mod'))) return null;
  return {
    stack: 'Go',
    profile: 'generic',
    commands: { test: 'go test ./...', lint: 'go vet ./...', format: 'gofmt -w {file}', build: 'go build ./...' },
  };
}

/** Devine la stack et propose un atelier.json. Ne lit que des fichiers de manifeste. */
export function detect(dir) {
  const found = detectNode(dir) ?? detectPython(dir) ?? detectRust(dir) ?? detectGo(dir)
    ?? { stack: 'inconnue', profile: 'generic', commands: { test: null } };
  const commands = Object.fromEntries(Object.entries(found.commands).filter(([k, v]) => k === 'test' || v !== null));
  const config = {
    $schema: 'https://raw.githubusercontent.com/Florian-Sorin/atelier/main/schemas/atelier.schema.json',
    version: 1,
    profile: found.profile,
    language: DEFAULT_LANGUAGE,
    commands,
  };
  if (found.app) config.app = found.app;
  config.secrets = [...DEFAULT_SECRETS];
  return { stack: found.stack, config };
}

function projectName(dir) {
  return readJson(join(dir, 'package.json'))?.name ?? basename(resolve(dir));
}

// ---------- Plan d'installation ----------

function listFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(abs));
    else out.push(abs);
  }
  return out;
}

function planTemplates(dir, name) {
  const actions = [];
  const copy = (srcDir, destDir) => {
    for (const src of listFiles(srcDir)) {
      const rel = relative(srcDir, src).split(sep).join('/');
      const path = `${destDir}/${rel}`;
      if (existsSync(join(dir, path))) actions.push({ path, kind: 'keep' });
      else actions.push({ path, kind: 'create', content: readFileSync(src, 'utf8').replaceAll('{{projet}}', name) });
    }
  };
  copy(join(TEMPLATES, 'atelier'), 'atelier');
  copy(join(TEMPLATES, 'agents'), 'docs/agents');
  return actions;
}

/** Découpe le bloc CLAUDE.md d'Atelier en sections de niveau 2. */
function claudeSections() {
  const text = readFileSync(join(TEMPLATES, 'CLAUDE.atelier.md'), 'utf8');
  return text.split(/^(?=## )/m).filter((s) => s.trim());
}

function planClaudeMd(dir) {
  const path = 'CLAUDE.md';
  const current = readText(join(dir, path));
  const missing = claudeSections().filter((section) => {
    const heading = section.split('\n')[0].trim();
    return !current.split('\n').some((line) => line.trim() === heading);
  });
  if (!missing.length) return { path, kind: 'keep' };
  const block = missing.join('\n').trimEnd() + '\n';
  if (!current) return { path, kind: 'create', content: block };
  const sep = current.endsWith('\n\n') ? '' : current.endsWith('\n') ? '\n' : '\n\n';
  return { path, kind: 'update', content: current + sep + block, note: `ajout de ${missing.map((s) => s.split('\n')[0].trim()).join(', ')}` };
}

/** Réglages partagés (versionnés) : langue, style de réponse, règles Read et bac à sable. */
function planSettings(dir, secrets, language, secretVars) {
  return planJsonMerge(dir, '.claude/settings.json', (s) => {
    const changes = [];
    // atelier.json est la source de la langue : init la recopie dans le réglage natif de Claude Code.
    if (s.language !== language) { s.language = language; changes.push(`langue ${language}`); }
    if (s.outputStyle === undefined) { s.outputStyle = DEFAULT_OUTPUT_STYLE; changes.push(`style ${DEFAULT_OUTPUT_STYLE}`); }
    s.permissions = isPlainObject(s.permissions) ? s.permissions : {};
    const deny = Array.isArray(s.permissions.deny) ? s.permissions.deny : [];
    const added = secrets.map(readDenyRule).filter((rule) => !deny.includes(rule));
    if (added.length) {
      s.permissions.deny = [...deny, ...added];
      changes.push(`${added.length} règle(s) Read refusée(s)`);
    }
    s.sandbox = isPlainObject(s.sandbox) ? s.sandbox : {};
    if (s.sandbox.enabled === undefined) { s.sandbox.enabled = true; changes.push('bac à sable activé'); }
    if (s.sandbox.allowUnsandboxedCommands === undefined) { s.sandbox.allowUnsandboxedCommands = false; changes.push('pas de relance hors bac à sable'); }
    changes.push(...mergeProjectSettings(s, secretVars));
    return changes;
  });
}

/** Réglages locaux (non versionnés) : chemins absolus des fichiers secrets, propres à cette machine. */
function planLocalSettings(dir, secrets) {
  const files = findSecretFiles(dir, secrets).map((rel) => resolve(dir, rel));
  return planJsonMerge(dir, '.claude/settings.local.json', (s) => {
    if (!files.length) return [];
    s.sandbox = isPlainObject(s.sandbox) ? s.sandbox : {};
    s.sandbox.credentials = isPlainObject(s.sandbox.credentials) ? s.sandbox.credentials : {};
    const list = Array.isArray(s.sandbox.credentials.files) ? s.sandbox.credentials.files : [];
    const known = new Set(list.map((f) => f?.path));
    const added = files.filter((f) => !known.has(f));
    if (!added.length) return [];
    s.sandbox.credentials.files = [...list, ...added.map((path) => ({ path, mode: 'deny' }))];
    return [`${added.length} fichier(s) secret(s) masqué(s) dans le bac à sable`];
  });
}

/** Les réglages locaux contiennent des chemins de la machine : ils ne doivent pas être versionnés. */
function planGitignore(dir) {
  const path = '.gitignore';
  if (!existsSync(join(dir, '.git'))) return null;
  const current = readText(join(dir, path));
  if (current.split('\n').some((l) => l.trim() === '.claude/settings.local.json')) return { path, kind: 'keep' };
  const sep = !current || current.endsWith('\n') ? '' : '\n';
  return { path, kind: current ? 'update' : 'create', content: `${current}${sep}.claude/settings.local.json\n`, note: 'réglages locaux exclus de git' };
}

function hasCommand(cmd) {
  try {
    execFileSync('sh', ['-c', `command -v ${cmd}`], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/** Programmes manquants pour le bac à sable sur cette machine. */
export function sandboxMissing(platform = process.platform, check = hasCommand) {
  if (platform === 'darwin') return [];
  if (platform === 'win32') return ['WSL2'];
  return ['bwrap', 'socat'].filter((c) => !check(c)).map((c) => (c === 'bwrap' ? 'bubblewrap' : c));
}

/** Calcule tout ce qu'init ferait, sans rien écrire. */
export function planInit(dir) {
  const warnings = [];
  const actions = [];
  const configFile = join(dir, CONFIG_FILE);
  let config;
  let stack = null;
  if (existsSync(configFile)) {
    config = readJson(configFile);
    const errors = config ? validate(config) : ['JSON illisible'];
    if (errors.length) {
      throw new ConfigError(`${CONFIG_FILE} existe mais est invalide, corrige-le puis relance :\n- ${errors.join('\n- ')}`);
    }
    actions.push({ path: CONFIG_FILE, kind: 'keep' });
  } else {
    const detected = detect(dir);
    stack = detected.stack;
    config = detected.config;
    actions.push({ path: CONFIG_FILE, kind: 'create', content: JSON.stringify(config, null, 2) + '\n', note: `stack ${stack}` });
    if (config.commands.test === null) warnings.push('Aucune commande de test détectée : renseigne commands.test dans atelier.json.');
    if (config.app) warnings.push(`Vérifie app.readyUrl (${config.app.readyUrl}) : le port est deviné.`);
  }
  const secrets = config.secrets ?? DEFAULT_SECRETS;
  const language = config.language ?? DEFAULT_LANGUAGE;
  actions.push(...planTemplates(dir, projectName(dir)));
  actions.push(planClaudeMd(dir));
  actions.push(planSettings(dir, secrets, language, config.secretVars));
  actions.push(planLocalSettings(dir, secrets));
  const gi = planGitignore(dir);
  if (gi) actions.push(gi);
  const missing = sandboxMissing();
  if (missing.length) {
    warnings.push(`Bac à sable indisponible sur cette machine : il manque ${missing.join(' et ')}. Sans lui, les commandes Bash tournent sans limite (voir docs/SECURITE.md).`);
  }
  return { stack, config, actions, warnings };
}

export function applyPlan(dir, plan) {
  for (const action of plan.actions) {
    if (action.kind === 'keep') continue;
    const file = resolve(dir, action.path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, action.content);
  }
}

function formatActions(actions, dryRun) {
  const label = { create: dryRun ? 'à créer' : 'créé', update: dryRun ? 'à compléter' : 'complété', keep: 'inchangé' };
  return actions.map((a) => `  ${label[a.kind].padEnd(11)}  ${a.path}${a.note ? `  (${a.note})` : ''}`);
}

function formatPlan(plan, dryRun) {
  const lines = formatActions(plan.actions, dryRun);
  const changed = plan.actions.filter((a) => a.kind !== 'keep').length;
  const out = [dryRun ? `Atelier init, aperçu : ${changed} fichier(s) à écrire.` : `Atelier init : ${changed} fichier(s) écrit(s).`, ...lines];
  const created = plan.actions.find((a) => a.path === CONFIG_FILE && a.kind === 'create');
  if (created) out.push('', `atelier.json proposé :`, created.content.trimEnd());
  if (plan.warnings.length) out.push('', 'À noter :', ...plan.warnings.map((w) => `  - ${w}`));
  return out.join('\n');
}

// ---------- État ----------

/** Résumé court de l'installation d'Atelier dans un projet. */
export function status(dir) {
  const lines = [];
  const issues = [];
  const settings = readJson(join(dir, '.claude/settings.json')) ?? {};
  let config;
  try {
    config = loadConfig(dir);
    const cmds = Object.entries(config.commands).filter(([, v]) => v).map(([k]) => k);
    const language = config.language ?? DEFAULT_LANGUAGE;
    lines.push(`atelier.json : profil ${config.profile ?? 'generic'}, langue ${language}, commandes ${cmds.join(', ') || 'aucune'}${config.app ? ', app' : ''}`);
    if (settings.language !== language) issues.push(`langue de .claude/settings.json (${settings.language ?? 'absente'}) différente d'atelier.json (${language}) : relance /atelier init`);
  } catch (err) {
    issues.push(err.message.split('\n')[0]);
  }
  const index = join(dir, 'atelier/INDEX.md');
  if (existsSync(index)) {
    const n = readText(index).trimEnd().split('\n').length;
    lines.push(`atelier/INDEX.md : ${n} lignes`);
    if (n > INDEX_MAX_LINES) issues.push(`atelier/INDEX.md dépasse ${INDEX_MAX_LINES} lignes : lance /fini pour le resserrer`);
  } else issues.push('atelier/INDEX.md absent : lance /atelier init');
  const adrDir = join(dir, 'docs/adr');
  const adrs = existsSync(adrDir) ? readdirSync(adrDir).filter((f) => /^\d{4}-.+\.md$/.test(f)) : [];
  lines.push(`Décisions (docs/adr/) : ${adrs.length}${adrs.length ? `, dernière ${adrs.sort().at(-1)}` : ''}`);
  const problems = readText(join(dir, 'atelier/docs/problemes.md')).match(/^## .+$/gm) ?? [];
  const realProblems = problems.filter((p) => !/AAAA-MM-JJ/.test(p));
  lines.push(`Problèmes notés : ${realProblems.length}${realProblems.length ? `, dernier « ${realProblems.at(-1).slice(3)} »` : ''}`);
  if (!readText(join(dir, 'CLAUDE.md')).includes('@atelier/INDEX.md')) issues.push('CLAUDE.md n\'importe pas atelier/INDEX.md');
  if (settings.sandbox?.enabled !== true) issues.push('bac à sable non activé dans .claude/settings.json');
  const missing = sandboxMissing();
  if (missing.length) issues.push(`bac à sable indisponible ici : il manque ${missing.join(' et ')}`);
  issues.push(...secretVarIssues(dir, config?.secretVars, SECRETS_COMMAND));
  return { lines, issues };
}

// ---------- Secrets ----------

const DOTENV = /(^|\/)\.env(\.(?!example$|sample$|template$)[^/]*)?$/;

/** Ce qui manque sur la machine pour ranger et charger les secrets. */
function secretToolsMissing() {
  const missing = ['pass', 'direnv'].filter((c) => !hasCommand(c));
  if (missing.length) return `Il manque ${missing.join(' et ')}. Sur Debian ou Ubuntu : sudo apt-get install ${missing.join(' ')}`;
  if (!existsSync(join(passStore(), '.gpg-id'))) {
    return 'pass n\'est pas encore initialisé. Crée une clé avec « gpg --full-generate-key », puis lance « pass init <ton adresse> ».';
  }
  return null;
}

/** Met en place les secrets. La valeur est saisie dans pass : ce script ne la voit jamais. */
async function setupSecrets(dir, dryRun) {
  const { secretVars } = loadConfig(dir);
  if (!secretVars?.length) throw new ConfigError('Aucun secret déclaré : ajoute secretVars dans atelier.json (voir docs/SECURITE.md).');
  // Sans bac à sable, charger les vraies valeurs les montrerait à Claude.
  if (readJson(join(dir, '.claude/settings.json'))?.sandbox?.enabled !== true) throw new ConfigError('Bac à sable non activé dans .claude/settings.json : lance d\'abord /atelier init. Rien n\'a été écrit.');
  const plan = planSecrets(dir, { project: projectName(dir), secretVars });
  const out = ['Secrets déclarés dans atelier.json, et seuls sites qui recevront la vraie valeur :'];
  for (const e of plan.entries) out.push(`  ${e.name} → ${e.hosts.join(', ')}  (pass : ${e.entry}, ${e.stored ? 'déjà rangé' : 'à saisir'})`);
  out.push('', 'Fichiers :', ...formatActions(plan.actions, true));
  const leftovers = findSecretFiles(dir, ['.env', '.env.*']).filter((f) => DOTENV.test(f));
  if (leftovers.length) plan.warnings.push(`${leftovers.join(', ')} : Claude et l'app qu'il lance ne peuvent pas lire ces fichiers. Mets leurs valeurs non secrètes dans .envrc, puis retire-en les secrets.`);
  if (plan.warnings.length) out.push('', 'À noter :', ...plan.warnings.map((w) => `  - ${w}`));
  console.log(out.join('\n'));
  if (dryRun) return 0;

  // Claude peut modifier atelier.json : la liste des sites doit être relue par un humain.
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new ConfigError('\nÀ lancer toi-même dans un terminal, hors de Claude Code : rien n\'a été écrit.');
  const missing = secretToolsMissing();
  if (missing) throw new ConfigError(`\n${missing}\nRien n'a été écrit.`);
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question('\nCes sites sont-ils les bons ? [o/N] ');
  rl.close();
  if (!/^(o|oui|y|yes)$/i.test(answer.trim())) { console.log('Rien n\'a été écrit.'); return 1; }

  for (const e of plan.entries.filter((x) => !x.stored)) {
    if (spawnSync('pass', ['insert', e.entry], { stdio: 'inherit' }).status !== 0) throw new ConfigError(`${e.name} n'a pas été rangé dans pass. Relance la commande pour reprendre.`);
  }
  applyPlan(dir, plan);
  console.log('\nC\'est en place. Relis .envrc, lance « direnv allow », puis démarre Claude Code depuis ce terminal.');
  return 0;
}

// ---------- Ligne de commande ----------

function parseArgs(argv) {
  const args = { command: argv[0], dir: process.cwd(), dryRun: false };
  for (let i = 1; i < argv.length; i++) {
    if (argv[i] === '--dry-run') args.dryRun = true;
    else if (argv[i] === '--dir') args.dir = resolve(argv[++i] ?? '.');
    else throw new ConfigError(`option inconnue : ${argv[i]}`);
  }
  return args;
}

async function main(argv) {
  const args = parseArgs(argv);
  if (!existsSync(args.dir) || !statSync(args.dir).isDirectory()) throw new ConfigError(`dossier introuvable : ${args.dir}`);
  if (args.command === 'init') {
    const plan = planInit(args.dir);
    if (!args.dryRun) applyPlan(args.dir, plan);
    console.log(formatPlan(plan, args.dryRun));
    return 0;
  }
  if (args.command === 'status') {
    const { lines, issues } = status(args.dir);
    console.log([...lines, ...(issues.length ? ['', 'À corriger :', ...issues.map((i) => `  - ${i}`)] : ['', 'Rien à corriger.'])].join('\n'));
    return issues.length ? 1 : 0;
  }
  if (args.command === 'secrets') return setupSecrets(args.dir, args.dryRun);
  console.error('Usage : atelier.mjs init [--dry-run] [--dir <projet>] | status [--dir <projet>] | secrets [--dry-run] [--dir <projet>]');
  return 3;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (err) {
    if (!(err instanceof ConfigError)) throw err;
    console.error(err.message);
    process.exitCode = 3;
  }
}
