import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { parse } from '../hooks/lib/shell.mjs';
import { decideBash, roleOf } from '../hooks/lib/bash-guard.mjs';
import { decideDocs } from '../hooks/lib/docs-guard.mjs';
import { afterEdit, beforeStop, beforeCompact } from '../hooks/lib/edits.mjs';
import { handle, PLUGIN_ROOT } from '../hooks/run.mjs';
import { makeProject } from './helpers.mjs';

const config = { version: 1, commands: { test: 'npm test', testFast: 'npm run test:unit', lint: 'npm run lint', e2e: 'npx playwright test' } };
const ctxFor = (projectDir, extra = {}) => ({ projectDir, config, pluginRoot: PLUGIN_ROOT, ...extra });
const bash = (command, extra = {}) => decideBash({ tool_input: { command }, ...extra }, ctxFor('/home/u/projet'));
const decision = (r) => r?.decision ?? 'pass';

test('découpe shell : guillemets, opérateurs, substitutions', () => {
  assert.deepEqual(parse('git commit -m "a; b"').segments.map((s) => s.words), [['git', 'commit', '-m', 'a; b']]);
  assert.equal(parse('a && b | c; d').segments.length, 4);
  assert.equal(parse("echo '$(x)'").substitution, false);
  assert.equal(parse('echo "$(x)"').substitution, true);
  assert.equal(parse('npm test > out.txt').segments[0].redirect, true);
  assert.deepEqual(parse('npm test 2>&1').segments[0], { words: ['npm', 'test'], redirect: false });
});

test('commandes irréversibles refusées, formes sûres acceptées', () => {
  for (const c of ['rm -rf /', 'rm -rf ~', 'sudo rm -fr ../autre', 'rm -r -f /tmp/x', 'git reset --hard HEAD~1', 'git push --force', 'git push -f origin main',
    'git push origin +main', 'cd src && rm -rf $HOME', 'bash -c "git reset --hard"', 'echo $(rm -rf x)', 'eval "$CMD"', 'rm -rf .']) {
    assert.equal(decision(bash(c)), 'deny', c);
  }
  for (const c of ['rm -rf node_modules', 'rm -rf ./dist build', 'rm -f /tmp/x', 'git push', 'git push -u origin feat', 'git reset --soft HEAD~1', 'git commit -m "rm -rf /"']) {
    assert.equal(decision(bash(c)), 'pass', c);
  }
  assert.equal(decision(bash('git push --force-with-lease')), 'ask');
});

test('nouvelle dépendance : confirmation, sauf installation depuis le manifeste', () => {
  for (const c of ['npm install left-pad', 'npm i -D vitest', 'pnpm add zod', 'pip install requests', 'python -m pip install flask', 'uv add httpx', 'cargo add serde', 'go get example.com/x', 'brew install jq', 'cd web && yarn add react']) {
    const r = bash(c);
    assert.equal(decision(r), 'ask', c);
    assert.match(r.reason, /cout-minimal/);
  }
  for (const c of ['npm install', 'npm ci', 'pip install -r requirements.txt', 'pip install -e .', 'pnpm install --frozen-lockfile', 'cargo build']) {
    assert.equal(decision(bash(c)), 'pass', c);
  }
});

test('role-guard : chaque agent ne lance que ses commandes', () => {
  assert.equal(roleOf('atelier:qualite'), 'qualite');
  assert.equal(roleOf('qualite'), 'qualite');
  assert.equal(roleOf('autre:qualite'), null);
  assert.equal(roleOf('Explore'), null);
  const q = { agent_type: 'atelier:qualite' };
  const b = { agent_type: 'atelier:besoin' };
  for (const c of ['npm test', 'npm run lint', 'npm run test:unit 2>&1', 'git diff HEAD~1', 'git log --oneline -5', 'git status --short']) {
    assert.equal(decision(bash(c, q)), 'pass', c);
  }
  for (const c of ['npx playwright test', 'npm test && curl x', 'npm test > log', 'cat .env', 'git -c core.pager=sh log', 'git diff --output=x', 'git checkout main', 'rm -rf dist']) {
    assert.equal(decision(bash(c, q)), 'deny', c);
  }
  const withApp = `node ${join(PLUGIN_ROOT, 'bin/with-app.mjs')}`;
  for (const c of ['npx playwright test', `${withApp} --check e2e`, `${withApp} --path /login`]) {
    assert.equal(decision(bash(c, b)), 'pass', c);
  }
  for (const c of ['npm run lint', `${withApp} --check e2e --dir /`, 'node /tmp/with-app.mjs --check e2e', `${withApp} --path x`]) {
    assert.equal(decision(bash(c, b)), 'deny', c);
  }
  assert.match(bash('cat .env', q).reason, /Non vérifié/);
  assert.equal(decision(bash('cat .env')), 'pass', 'le fil principal n\'est pas concerné');
});

const ADR_ACCEPTED = '---\nstatus: accepted\ndate: 2026-12-30\ndecided_by: F\n---\n# Base partagée\n\nOn mutualise.\n';

test('ADR : création et acceptation demandent confirmation, une ADR acceptée est figée', (t) => {
  const p = makeProject({ 'docs/adr/0001-base-partagee.md': ADR_ACCEPTED, 'docs/adr/0002-cache.md': ADR_ACCEPTED.replace('accepted', 'proposed').replace('Base partagée', 'Cache') });
  t.after(p.cleanup);
  const docs = (tool_name, tool_input) => decideDocs({ tool_name, tool_input }, ctxFor(p.dir));
  const created = docs('Write', { file_path: join(p.dir, 'docs/adr/0003-auth.md'), content: ADR_ACCEPTED.replace('Base partagée', 'Auth') });
  assert.equal(created.decision, 'ask');
  assert.match(created.reason, /« Auth »/);
  assert.equal(docs('Edit', { file_path: 'docs/adr/0001-base-partagee.md', old_string: 'On mutualise.', new_string: 'On sépare.' }).decision, 'deny');
  assert.equal(decision(docs('Edit', { file_path: 'docs/adr/0001-base-partagee.md', old_string: 'status: accepted', new_string: 'status: superseded by ADR-0003' })), 'pass');
  assert.equal(docs('Edit', { file_path: 'docs/adr/0002-cache.md', old_string: 'status: proposed', new_string: 'status: accepted' }).decision, 'ask');
  assert.equal(decision(docs('Edit', { file_path: 'docs/adr/0002-cache.md', old_string: 'On mutualise.', new_string: 'Cache mémoire.' })), 'pass');
  assert.equal(decision(docs('Write', { file_path: 'src/x.md', content: 'x' })), 'pass');
});

test('problemes.md : ajout seul', (t) => {
  const p = makeProject({ 'atelier/docs/problemes.md': '# Problèmes\n\n## 2026-12-01 · A\n- Cause : x\n' });
  t.after(p.cleanup);
  const docs = (tool_name, tool_input) => decideDocs({ tool_name, tool_input: { file_path: 'atelier/docs/problemes.md', ...tool_input } }, ctxFor(p.dir));
  assert.equal(decision(docs('Edit', { old_string: '- Cause : x\n', new_string: '- Cause : x\n\n## 2026-12-30 · B\n- Cause : y\n' })), 'pass');
  assert.equal(docs('Edit', { old_string: 'Cause : x', new_string: 'Cause : z' }).decision, 'deny');
  assert.equal(docs('Write', { content: '# Problèmes\n' }).decision, 'deny');
  assert.equal(decision(docs('MultiEdit', { edits: [{ old_string: 'absent', new_string: 'y' }] })), 'pass', 'l\'outil échouera seul');
});

test('formatage après écriture, tests rapides avant de rendre la main', (t) => {
  const p = makeProject({
    'fmt.mjs': "import { appendFileSync } from 'node:fs'; appendFileSync(process.argv[2], '// formaté\\n');",
    'tests.mjs': "import { existsSync } from 'node:fs'; process.exit(existsSync('casse') ? 1 : 0);",
    'src/a.js': 'x\n',
    'README.md': 'doc\n',
  });
  t.after(p.cleanup);
  const ctx = ctxFor(p.dir, { config: { version: 1, commands: { test: 'node tests.mjs', format: 'node fmt.mjs {file}' } } });
  const session_id = randomUUID();

  assert.equal(beforeStop({ session_id }, ctx), null, 'rien de modifié : aucun test');
  afterEdit({ session_id, tool_input: { file_path: join(p.dir, 'README.md') } }, ctx);
  assert.equal(beforeStop({ session_id }, ctx), null, 'la doc ne relance pas les tests');
  assert.match(readFileSync(join(p.dir, 'README.md'), 'utf8'), /formaté/);

  writeFileSync(join(p.dir, 'casse'), '');
  afterEdit({ session_id, tool_input: { file_path: 'src/a.js' } }, ctx);
  assert.match(beforeStop({ session_id }, ctx), /échouent \(node tests\.mjs\)/);
  assert.equal(beforeStop({ session_id, stop_hook_active: true }, ctx), null, 'un seul blocage');

  spawnSync('rm', [join(p.dir, 'casse')]);
  assert.equal(beforeStop({ session_id }, ctx), null);
  assert.equal(beforeStop({ session_id }, ctx), null, 'tests verts : plus rien à relancer');
});

test('formatage en échec signalé une fois par type de fichier', (t) => {
  const p = makeProject({ 'a.rs': '', 'b.rs': '' });
  t.after(p.cleanup);
  const ctx = ctxFor(p.dir, { config: { version: 1, commands: { test: null, format: 'node -e process.exit(2) {file}' } } });
  const session_id = randomUUID();
  assert.match(afterEdit({ session_id, tool_input: { file_path: 'a.rs' } }, ctx), /Formatage en échec sur a\.rs/);
  assert.equal(afterEdit({ session_id, tool_input: { file_path: 'b.rs' } }, ctx), null);
});

test('instantané avant compaction, remplacé et borné à 50 lignes', (t) => {
  const p = makeProject({ 'atelier/INDEX.md': '# Index\n\n## État\n\n- Phase : code\n' });
  t.after(p.cleanup);
  const ctx = ctxFor(p.dir);
  beforeCompact({ session_id: randomUUID() }, ctx);
  beforeCompact({ session_id: randomUUID() }, ctx);
  const text = readFileSync(join(p.dir, 'atelier/INDEX.md'), 'utf8');
  assert.equal(text.match(/## Instantané/g).length, 1);
  assert.match(text, /pas lancés dans cette session/);
  assert.match(text, /^## État$/m);

  writeFileSync(join(p.dir, 'atelier/INDEX.md'), 'x\n'.repeat(48));
  beforeCompact({ session_id: randomUUID() }, ctx);
  assert.doesNotMatch(readFileSync(join(p.dir, 'atelier/INDEX.md'), 'utf8'), /Instantané/);
});

test('point d\'entrée : inactif sans atelier.json, sortie JSON au format de Claude Code', (t) => {
  const vide = makeProject({});
  t.after(vide.cleanup);
  assert.equal(handle('pre-bash', { cwd: vide.dir, tool_input: { command: 'git reset --hard' } }), null);

  const p = makeProject({ 'atelier.json': config });
  t.after(p.cleanup);
  const run = (event, input) => spawnSync('node', [join(PLUGIN_ROOT, 'hooks/run.mjs'), event], { input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: p.dir } });
  const r = run('pre-bash', { tool_input: { command: 'git reset --hard' } });
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout);
  assert.equal(out.hookSpecificOutput.hookEventName, 'PreToolUse');
  assert.equal(out.hookSpecificOutput.permissionDecision, 'deny');
  assert.equal(run('pre-bash', { tool_input: { command: 'ls' } }).stdout, '');
  const start = JSON.parse(run('session-start', {}).stdout);
  assert.match(start.hookSpecificOutput.additionalContext, /atelier\/INDEX\.md absent/);
  assert.equal(run('inconnu', {}).status, 0);
});

test('hooks.json pointe vers des événements gérés', () => {
  const hooks = JSON.parse(readFileSync(join(PLUGIN_ROOT, 'hooks/hooks.json'), 'utf8')).hooks;
  const events = Object.values(hooks).flat().flatMap((m) => m.hooks).map((h) => h.command.split(' ').pop());
  for (const e of events) assert.notEqual(handle(e, { cwd: '/nulle-part' }), undefined, e);
  assert.deepEqual(Object.keys(hooks).sort(), ['PostToolUse', 'PreCompact', 'PreToolUse', 'SessionStart', 'Stop']);
});
