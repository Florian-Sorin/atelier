import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withApp, EXIT } from '../bin/with-app.mjs';
import { makeProject, freePort } from './helpers.mjs';

const SERVER = `
import { createServer } from 'node:http';
const [port, delay = '0', crash = ''] = process.argv.slice(2);
if (crash) process.exit(4);
setTimeout(() => createServer((req, res) => {
  res.statusCode = req.url === '/boom' ? 500 : 200;
  res.end('ok');
}).listen(Number(port), '127.0.0.1'), Number(delay));
`;

async function project({ args = '', check, timeoutSeconds = 10 } = {}) {
  const port = await freePort();
  const p = makeProject({
    'server.mjs': SERVER,
    'pass.mjs': `const r = await fetch(process.env.ATELIER_APP_URL); process.exit(r.ok ? 0 : 1);`,
    'fail.mjs': 'process.exit(3);',
    'atelier.json': {
      version: 1,
      commands: { test: null, ...(check ? { e2e: check } : {}) },
      app: { run: `node server.mjs ${port} ${args}`.trim(), readyUrl: `http://127.0.0.1:${port}`, timeoutSeconds },
    },
  });
  return { ...p, url: `http://127.0.0.1:${port}` };
}

async function isDown(url) {
  try { await fetch(url, { signal: AbortSignal.timeout(1000) }); return false; } catch { return true; }
}
const quiet = () => {};

test('lance l\'app, vérifie readyUrl, puis l\'arrête', async (t) => {
  const p = await project({ args: '300' });
  t.after(p.cleanup);
  const r = await withApp({ dir: p.dir, log: quiet });
  assert.equal(r.code, EXIT.ok, r.message);
  assert.ok(await isDown(p.url), 'l\'app tourne encore');
});

test('lance la commande de vérification avec ATELIER_APP_URL', async (t) => {
  const p = await project({ check: 'node pass.mjs' });
  t.after(p.cleanup);
  const r = await withApp({ dir: p.dir, check: 'e2e', log: quiet });
  assert.equal(r.code, EXIT.ok, r.message);
  assert.ok(await isDown(p.url));
});

test('vérification en échec : code 1 et app arrêtée', async (t) => {
  const p = await project({ check: 'node fail.mjs' });
  t.after(p.cleanup);
  const r = await withApp({ dir: p.dir, check: 'e2e', log: quiet });
  assert.equal(r.code, EXIT.checkFailed);
  assert.ok(await isDown(p.url));
});

test('erreur serveur sur --path : code 1', async (t) => {
  const p = await project();
  t.after(p.cleanup);
  const r = await withApp({ dir: p.dir, path: '/boom', log: quiet });
  assert.equal(r.code, EXIT.checkFailed);
});

test('app qui plante au démarrage : code 2, sans attendre le délai', async (t) => {
  const p = await project({ args: '0 crash', timeoutSeconds: 60 });
  t.after(p.cleanup);
  const start = Date.now();
  const r = await withApp({ dir: p.dir, log: quiet });
  assert.equal(r.code, EXIT.notReady);
  assert.ok(Date.now() - start < 10000);
});

test('app jamais prête : code 2 après timeoutSeconds, app arrêtée', async (t) => {
  const p = await project({ args: '60000', timeoutSeconds: 5 });
  t.after(p.cleanup);
  const r = await withApp({ dir: p.dir, log: quiet });
  assert.equal(r.code, EXIT.notReady);
  assert.match(r.message, /ne répond pas après 5 s/);
});

test('refuse une commande de vérification libre ou absente', async (t) => {
  const p = await project();
  t.after(p.cleanup);
  assert.equal((await withApp({ dir: p.dir, check: 'rm -rf /', log: quiet })).code, EXIT.config);
  assert.equal((await withApp({ dir: p.dir, check: 'e2e', log: quiet })).code, EXIT.config);
});
