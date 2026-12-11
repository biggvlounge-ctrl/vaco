// VACO OPERATOR -- an authority service with no operators is a silent
// full outage (every group-2 route refuses with no way to fix it), and
// nothing said so out loud at boot.
//
// `bootstrap()`'s own comment already calls this correct behaviour --
// "an authority service that invents its own first authority is not
// one" -- and that reasoning is sound. The gap was observability, not
// behaviour: `bootstrap()` returns `null` for two different reasons
// (operators already exist, the ordinary steady state; or
// VACO_OPERATOR_BOOTSTRAP was never set on a genuinely empty store, a
// real misconfiguration), and server.js logged nothing in either case.
// This spawns the real server both ways and asserts the warning fires
// exactly where it should.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const APP_DIR = path.join(__dirname, '..');
const DEPS = fs.existsSync(path.join(APP_DIR, 'node_modules', 'express'));
const SKIP = DEPS ? false
  : 'vaco-operator/node_modules is absent -- these spawn a real server and need `npm install` first';

const STORE_FILE = path.join(APP_DIR, 'data', 'store.json');

function startServer(extraEnv) {
  const port = 9500 + Math.floor(Math.random() * 400);
  const env = { ...process.env, PORT: String(port), VACO_SERVICE_AUTH_MODE: 'off', VACO_AUDIT_MODE: 'off' };
  delete env.VACO_OPERATOR_BOOTSTRAP;
  Object.assign(env, extraEnv);

  const child = spawn('node', ['server.js'], {
    cwd: APP_DIR,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (d) => { stdout += d.toString(); });
  child.stderr.on('data', (d) => { stderr += d.toString(); });

  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('vaco-operator did not start within 10s')), 10000);
    child.stdout.on('data', (d) => {
      if (d.toString().includes('listening')) { clearTimeout(timer); resolve(); }
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`vaco-operator exited before listening (code ${code})`));
    });
  });

  return { child, ready, logs: () => ({ stdout, stderr }) };
}

test('warns loudly when no operators exist and VACO_OPERATOR_BOOTSTRAP is unset', { skip: SKIP }, async () => {
  fs.rmSync(STORE_FILE, { force: true });
  const { child, ready, logs } = startServer({});
  try {
    await ready;
    // onReady's warning runs synchronously inside the same callback that
    // resolves the store gate, before the "listening" line is possible
    // to observe from outside -- give the event loop one more tick so
    // any console.warn queued in the same turn has actually flushed.
    await new Promise((resolve) => setTimeout(resolve, 200));
    const { stderr } = logs();
    assert.match(
      stderr,
      /no operators exist and VACO_OPERATOR_BOOTSTRAP is unset/,
      `expected the startup warning on stderr, got: ${stderr || '(empty)'}`,
    );
  } finally {
    child.kill();
    fs.rmSync(STORE_FILE, { force: true });
  }
});

test('does not warn when a real bootstrap credential seeds the first operator', { skip: SKIP }, async () => {
  fs.rmSync(STORE_FILE, { force: true });
  const { child, ready, logs } = startServer({ VACO_OPERATOR_BOOTSTRAP: 'vop_test_bootstrap_warning_credential' });
  try {
    await ready;
    await new Promise((resolve) => setTimeout(resolve, 200));
    const { stdout, stderr } = logs();
    assert.match(stdout, /bootstrap operator .* seeded/, `expected the seeded-operator log, got: ${stdout}`);
    assert.doesNotMatch(
      stderr,
      /no operators exist and VACO_OPERATOR_BOOTSTRAP is unset/,
      'should not warn about a missing bootstrap when one was actually provided',
    );
  } finally {
    child.kill();
    fs.rmSync(STORE_FILE, { force: true });
  }
});
