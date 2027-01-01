import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { planInit, applyPlan } from '../bin/atelier.mjs';
import { validate } from '../bin/lib/config.mjs';
import { passEntry, planSecrets, secretVarIssues } from '../bin/lib/secret-vars.mjs';
import { runCommand } from '../hooks/lib/run-command.mjs';
import { makeProject } from './helpers.mjs';

const ATELIER = resolve(dirname(new URL(import.meta.url).pathname), '../bin/atelier.mjs');
const MAIL = { name: 'EMAIL_API_KEY', hosts: ['api.example.com'] };
const S3 = { name: 'S3_SECRET', accessKeyId: 'S3_ID', hosts: ['s3.example.com'] };
const config = (secretVars) => ({ version: 1, commands: { test: null }, secretVars });
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** Projet et dossiers personnels temporaires : les vrais réglages de la machine ne sont jamais touchés. */
function setup(t, secretVars, files = {}) {
  const p = makeProject({ 'package.json': { name: '@moi/demo' }, 'atelier.json': config(secretVars), ...files });
  const home = makeProject();
  t.after(p.cleanup);
  t.after(home.cleanup);
  const env = { CLAUDE_CONFIG_DIR: join(home.dir, 'claude'), PASSWORD_STORE_DIR: join(home.dir, 'pass') };
  const plan = () => planSecrets(p.dir, { project: '@moi/demo', secretVars, env });
  return { dir: p.dir, env, plan, user: join(env.CLAUDE_CONFIG_DIR, 'settings.json') };
}

test('secretVars : noms et sites seulement, jamais de valeur ni de site trop large', () => {
  assert.deepEqual(validate(config([MAIL, S3, { name: 'X', hosts: ['*.example.com'] }])), []);
  const bad = [
    'x', [{ name: 'A' }], [{ name: 'A', hosts: [] }], [{ name: 'A B', hosts: ['a.com'] }], [{ name: "A'$(id)", hosts: ['a.com'] }],
    [{ name: 'A', hosts: ['*'] }], [{ name: 'A', hosts: ['*.com'] }], [{ name: 'A', hosts: ['https://a.com/x'] }],
    [{ ...MAIL, value: 'secret' }], [MAIL, MAIL], [{ ...S3, accessKeyId: 'S3_SECRET' }],
  ];
  for (const v of bad) assert.notDeepEqual(validate(config(v)), [], JSON.stringify(v));
});

test('secrets : masque les variables, associe la paire S3 et écrit .envrc sans valeur', (t) => {
  const s = setup(t, [MAIL, S3], { '.envrc': 'export MODE=local' });
  applyPlan(s.dir, s.plan());

  const { sandbox } = json(s.user);
  assert.deepEqual(sandbox.network.tlsTerminate, {});
  assert.deepEqual(sandbox.credentials.envVars, [
    { name: 'EMAIL_API_KEY', mode: 'mask', injectHosts: ['api.example.com'] },
    { name: 'S3_ID', mode: 'mask', injectHosts: ['s3.example.com'] },
    { name: 'S3_SECRET', mode: 'mask', injectHosts: ['s3.example.com'] },
  ]);
  assert.deepEqual(sandbox.credentials.awsPairs, [{ accessKeyIdVar: 'S3_ID', secretAccessKeyVar: 'S3_SECRET' }]);

  const project = json(join(s.dir, '.claude/settings.json'));
  assert.deepEqual(project.sandbox.network.allowedDomains, ['api.example.com', 's3.example.com']);
  assert.equal(project.sandbox.failIfUnavailable, true);
  assert.equal(project.env.NODE_USE_ENV_PROXY, '1');

  const envrc = readFileSync(join(s.dir, '.envrc'), 'utf8');
  assert.ok(envrc.startsWith('export MODE=local\n'));
  assert.match(envrc, /^export EMAIL_API_KEY="\$\(pass show 'atelier\/moi-demo\/EMAIL_API_KEY'\)"$/m);
  assert.ok(s.plan().actions.every((a) => a.kind === 'keep'), 'un second passage ne change rien');
});

test('secrets : complète les réglages personnels sans écraser un choix, et montre tous les sites', (t) => {
  const s = setup(t, [MAIL, { name: 'BLOQUEE', hosts: ['b.example.com'] }]);
  mkdirSync(dirname(s.user), { recursive: true });
  writeFileSync(s.user, JSON.stringify({
    model: 'sonnet',
    sandbox: { credentials: { envVars: [{ name: 'EMAIL_API_KEY', mode: 'mask', injectHosts: ['autre.example.com'] }, { name: 'BLOQUEE', mode: 'deny' }] } },
  }));
  const plan = s.plan();
  assert.deepEqual(plan.entries[0].hosts, ['autre.example.com', 'api.example.com']);
  assert.ok(plan.warnings.some((w) => /BLOQUEE/.test(w)));
  applyPlan(s.dir, plan);
  const user = json(s.user);
  assert.equal(user.model, 'sonnet');
  assert.deepEqual(user.sandbox.credentials.envVars[1], { name: 'BLOQUEE', mode: 'deny' });
});

test('secrets : .envrc garde le reste du fichier quand la liste change', (t) => {
  const s = setup(t, [MAIL]);
  applyPlan(s.dir, s.plan());
  const file = join(s.dir, '.envrc');
  writeFileSync(file, `${readFileSync(file, 'utf8')}export APRES=1\n`);
  applyPlan(s.dir, planSecrets(s.dir, { project: 'demo', secretVars: [S3], env: s.env }));
  const envrc = readFileSync(file, 'utf8');
  assert.ok(!envrc.includes('EMAIL_API_KEY'));
  assert.match(envrc, /S3_SECRET/);
  assert.match(envrc, /export APRES=1\n$/);
});

test('secrets : refuse d\'écrire sans humain devant le terminal', (t) => {
  const s = setup(t, [MAIL]);
  const run = (...args) => spawnSync('node', [ATELIER, 'secrets', ...args, '--dir', s.dir], { encoding: 'utf8', env: { ...process.env, ...s.env } });
  assert.match(run('--dry-run').stderr, /Bac à sable non activé/);
  applyPlan(s.dir, planInit(s.dir));
  const r = run();
  assert.equal(r.status, 3);
  assert.match(r.stderr, /dans un terminal/);
  assert.equal(run('--dry-run').status, 0);
  assert.ok(!existsSync(s.user) && !existsSync(join(s.dir, '.envrc')));
});

test('status : signale une valeur visible, un secret non chargé et les commandes exclues', (t) => {
  const s = setup(t, [MAIL]);
  const issues = (extra = {}) => secretVarIssues(s.dir, [MAIL], 'CMD', { ...s.env, ...extra });
  assert.ok(issues({ EMAIL_API_KEY: 'x' }).some((i) => /vraie valeur visible/.test(i)));
  assert.ok(issues().some((i) => /CMD$/.test(i)));
  applyPlan(s.dir, s.plan());
  assert.deepEqual(issues({ EMAIL_API_KEY: 'x' }), []);
  assert.ok(issues().some((i) => /non chargé/.test(i)));
  writeFileSync(join(s.dir, '.claude/settings.local.json'), JSON.stringify({ sandbox: { excludedCommands: ['docker *'] } }));
  assert.ok(issues({ EMAIL_API_KEY: 'x' }).some((i) => /docker \*/.test(i)));
  assert.deepEqual(secretVarIssues(s.dir, undefined, 'CMD', {}), []);
});

test('init pose la partie versionnée des secretVars', (t) => {
  const s = setup(t, [MAIL]);
  applyPlan(s.dir, planInit(s.dir));
  assert.deepEqual(json(join(s.dir, '.claude/settings.json')).sandbox.network.allowedDomains, ['api.example.com']);
  assert.deepEqual(planInit(s.dir).actions.filter((a) => a.kind !== 'keep'), []);
});

test('hooks : les commandes lancées hors du bac à sable ne reçoivent pas les secrets', (t) => {
  process.env.S3_SECRET = 'vraie';
  process.env.S3_ID = 'vraie';
  t.after(() => { delete process.env.S3_SECRET; delete process.env.S3_ID; });
  const show = 'node -p "[process.env.S3_SECRET, process.env.S3_ID, typeof process.env.PATH].join()"';
  assert.equal(runCommand(show, process.cwd(), 10000, [S3]).output, ',,string');
});

test('chemin pass : le nom du projet ne peut pas sortir du dossier atelier', () => {
  assert.equal(passEntry('../../x', 'A'), 'atelier/x/A');
  assert.equal(passEntry('@moi/app', 'A'), 'atelier/moi-app/A');
  assert.equal(passEntry("a'b", 'A'), 'atelier/a-b/A');
});
