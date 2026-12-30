import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { detect, planInit, applyPlan, status, sandboxMissing } from '../bin/atelier.mjs';
import { validate } from '../bin/lib/config.mjs';
import { patternToRegExp, readDenyRule, findSecretFiles } from '../bin/lib/secrets.mjs';
import { makeProject } from './helpers.mjs';

const read = (dir, p) => readFileSync(join(dir, p), 'utf8');
const readJson = (dir, p) => JSON.parse(read(dir, p));

test('détecte un projet web Node et propose un atelier.json valide', (t) => {
  const p = makeProject({
    'package.json': { name: 'demo', scripts: { test: 'vitest run', dev: 'vite', lint: 'eslint .', build: 'vite build' }, devDependencies: { vite: '5', prettier: '3', '@playwright/test': '1' } },
    'pnpm-lock.yaml': '',
  });
  t.after(p.cleanup);
  const { stack, config } = detect(p.dir);
  assert.equal(stack, 'Node (pnpm)');
  assert.equal(config.profile, 'web');
  assert.equal(config.commands.test, 'pnpm test');
  assert.equal(config.commands.lint, 'pnpm run lint');
  assert.equal(config.commands.format, 'pnpm exec prettier --write {file}');
  assert.equal(config.commands.e2e, 'pnpm exec playwright test');
  assert.deepEqual(config.app, { run: 'pnpm run dev', readyUrl: 'http://localhost:5173', timeoutSeconds: 60 });
  assert.deepEqual(validate(config), []);
});

test('détecte Python, Rust, Go, et un dossier vide sans inventer de test', (t) => {
  const cases = [
    [{ 'pyproject.toml': '[tool.ruff]\n[project]\ndependencies=["pytest"]' }, 'pytest', 'ruff check .'],
    [{ 'Cargo.toml': '[package]' }, 'cargo test', 'cargo clippy -- -D warnings'],
    [{ 'go.mod': 'module x' }, 'go test ./...', 'go vet ./...'],
    [{}, null, undefined],
  ];
  for (const [files, testCmd, lint] of cases) {
    const p = makeProject(files);
    t.after(p.cleanup);
    const { config } = detect(p.dir);
    assert.equal(config.commands.test, testCmd);
    assert.equal(config.commands.lint, lint);
    assert.deepEqual(validate(config), []);
  }
});

test('init crée le nécessaire, puis ne change plus rien au second passage', (t) => {
  const p = makeProject({
    'package.json': { name: 'demo', scripts: { test: 'node --test' } },
    '.git/HEAD': 'ref: refs/heads/main\n',
    '.env': 'TOKEN=x',
    'config/secrets/db.json': '{}',
    'node_modules/pkg/.env': 'ignoré',
  });
  t.after(p.cleanup);
  applyPlan(p.dir, planInit(p.dir));

  for (const f of ['atelier.json', 'atelier/INDEX.md', 'atelier/docs/problemes.md', 'docs/agents/domain.md', 'CLAUDE.md']) {
    assert.ok(existsSync(join(p.dir, f)), `${f} manquant`);
  }
  assert.match(read(p.dir, 'atelier/INDEX.md'), /^# demo · Index Atelier/);
  assert.match(read(p.dir, 'CLAUDE.md'), /@atelier\/INDEX\.md/);

  const settings = readJson(p.dir, '.claude/settings.json');
  assert.ok(settings.permissions.deny.includes('Read(**/.env)'));
  assert.ok(settings.permissions.deny.includes('Read(./**/secrets/**)'));
  assert.equal(settings.outputStyle, 'Concise');
  assert.equal(settings.sandbox.enabled, true);
  assert.equal(settings.sandbox.allowUnsandboxedCommands, false);

  const local = readJson(p.dir, '.claude/settings.local.json');
  const paths = local.sandbox.credentials.files.map((f) => f.path);
  assert.deepEqual(paths, [join(p.dir, '.env'), join(p.dir, 'config/secrets/db.json')]);
  assert.ok(local.sandbox.credentials.files.every((f) => f.mode === 'deny'));
  assert.match(read(p.dir, '.gitignore'), /^\.claude\/settings\.local\.json$/m);

  const second = planInit(p.dir);
  assert.deepEqual(second.actions.filter((a) => a.kind !== 'keep'), []);
});

test('init respecte les fichiers et réglages existants', (t) => {
  const p = makeProject({
    'CLAUDE.md': '# Projet\n\nMes règles.\n\n## Agent skills\n\nDéjà réglé.\n',
    'atelier/INDEX.md': 'mon index\n',
    '.claude/settings.json': { permissions: { deny: ['Bash(curl *)', 'Read(**/.env)'] }, sandbox: { enabled: false }, model: 'sonnet', outputStyle: 'Explanatory' },
  });
  t.after(p.cleanup);
  applyPlan(p.dir, planInit(p.dir));

  const claude = read(p.dir, 'CLAUDE.md');
  assert.ok(claude.startsWith('# Projet\n\nMes règles.\n'));
  assert.equal(claude.match(/^## Agent skills$/gm).length, 1);
  assert.match(claude, /^## Atelier$/m);
  assert.match(claude, /^## Code minimal$/m);
  assert.equal(read(p.dir, 'atelier/INDEX.md'), 'mon index\n');

  const settings = readJson(p.dir, '.claude/settings.json');
  assert.equal(settings.model, 'sonnet');
  assert.equal(settings.outputStyle, 'Explanatory', 'un style déjà choisi n\'est pas écrasé');
  assert.equal(settings.sandbox.enabled, false, 'un choix explicite n\'est pas écrasé');
  assert.equal(settings.permissions.deny[0], 'Bash(curl *)');
  assert.equal(settings.permissions.deny.filter((r) => r === 'Read(**/.env)').length, 1);
  assert.ok(!existsSync(join(p.dir, '.gitignore')), 'pas de .gitignore hors dépôt git');
});

test('init refuse un atelier.json invalide sans rien écrire', (t) => {
  const p = makeProject({ 'atelier.json': { version: 1, commands: { test: 'npm test && curl evil' } } });
  t.after(p.cleanup);
  assert.throws(() => planInit(p.dir), /invalide/);
  assert.ok(!existsSync(join(p.dir, 'CLAUDE.md')));
});

test('motifs de secrets : syntaxe gitignore simplifiée', (t) => {
  assert.ok(patternToRegExp('.env').test('.env'));
  assert.ok(patternToRegExp('.env').test('apps/web/.env'));
  assert.ok(!patternToRegExp('.env').test('.envrc'));
  assert.ok(patternToRegExp('.env.*').test('.env.local'));
  assert.ok(patternToRegExp('**/*.pem').test('a/b/c.pem'));
  assert.ok(patternToRegExp('**/*.pem').test('c.pem'));
  assert.ok(patternToRegExp('**/secrets/**').test('secrets/x'));
  assert.ok(patternToRegExp('config/*.json').test('config/a.json'));
  assert.ok(!patternToRegExp('config/*.json').test('sub/config/a.json'));
  assert.equal(readDenyRule('.env'), 'Read(**/.env)');
  assert.equal(readDenyRule('config/*.json'), 'Read(./config/*.json)');

  const p = makeProject({ 'a/.env': '', 'a/b.key': '', '.git/x.key': '', 'readme.md': '' });
  t.after(p.cleanup);
  assert.deepEqual(findSecretFiles(p.dir, ['.env', '**/*.key']), ['a/.env', 'a/b.key']);
});

test('status signale ce qui manque', (t) => {
  const p = makeProject({});
  t.after(p.cleanup);
  assert.ok(status(p.dir).issues.some((i) => /atelier\.json introuvable/.test(i)));
  applyPlan(p.dir, planInit(p.dir));
  writeFileSync(join(p.dir, 'atelier/INDEX.md'), 'x\n'.repeat(60));
  const { issues } = status(p.dir);
  assert.ok(issues.some((i) => /dépasse 50 lignes/.test(i)));
  assert.ok(!issues.some((i) => /atelier\.json/.test(i)));
});

test('bac à sable : programmes manquants selon la plateforme', () => {
  assert.deepEqual(sandboxMissing('darwin'), []);
  assert.deepEqual(sandboxMissing('linux', () => true), []);
  assert.deepEqual(sandboxMissing('linux', (c) => c !== 'socat'), ['socat']);
  assert.deepEqual(sandboxMissing('win32'), ['WSL2']);
});

test('langue : atelier.json est la source, init la recopie dans le réglage natif', (t) => {
  const p = makeProject({ '.claude/settings.json': { language: 'japanese' } });
  t.after(p.cleanup);
  applyPlan(p.dir, planInit(p.dir));
  assert.equal(readJson(p.dir, 'atelier.json').language, 'french');
  assert.equal(readJson(p.dir, '.claude/settings.json').language, 'french');
  assert.match(read(p.dir, 'CLAUDE.md'), /réglage `language`/);
  assert.ok(!status(p.dir).issues.some((i) => /langue/.test(i)));

  const config = readJson(p.dir, 'atelier.json');
  writeFileSync(join(p.dir, 'atelier.json'), JSON.stringify({ ...config, language: 'english' }));
  assert.ok(status(p.dir).issues.some((i) => /langue .*french.* différente .*english/.test(i)));
  applyPlan(p.dir, planInit(p.dir));
  assert.equal(readJson(p.dir, '.claude/settings.json').language, 'english');
});

test('langue : une valeur qui n\'est pas un nom de langue est refusée', () => {
  for (const language of ['', 'fr;rm', 'Écris en français']) {
    assert.notDeepEqual(validate({ version: 1, language, commands: { test: null } }), [], language);
  }
  assert.deepEqual(validate({ version: 1, language: 'brazilian portuguese', commands: { test: null } }), []);
});
