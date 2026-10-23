import { strict as assert } from 'node:assert';
import { spawn, type ChildProcess } from 'node:child_process';
import { join } from 'node:path';
import { Given, When, Then, BeforeAll, AfterAll, setDefaultTimeout } from '@cucumber/cucumber';

setDefaultTimeout(60_000);

const PORT = 6417;
const BASE_URL = `http://localhost:${PORT}`;
// CWD when this runs is parkingapp-ui/ (Taskfile sets dir: parkingapp-ui)
const STANDALONE = join(process.cwd(), '.next/standalone/server.js');

let serverProcess: ChildProcess | null = null;
let lastStatus = 0;
let lastHtml = '';

async function isReady(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/parking-lots`);
    return res.status < 500;
  } catch {
    return false;
  }
}

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

BeforeAll(async function () {
  if (await isReady()) return;

  serverProcess = spawn('node', [STANDALONE], {
    env: { ...process.env, PORT: String(PORT), HOSTNAME: '0.0.0.0', NODE_ENV: 'production' },
    stdio: 'pipe',
  });

  for (let i = 0; i < 20; i++) {
    await wait(1000);
    if (await isReady()) break;
  }
});

AfterAll(async function () {
  if (serverProcess) {
    serverProcess.kill('SIGTERM');
    serverProcess = null;
  }
});

Given('the app is serving on port {int}', async function (_port: number) {
  const ready = await isReady();
  assert.ok(ready, `App is not responding on port ${PORT}`);
});

// ── Parking Lots ───────────────────────────────────────────────────────────────

When('a GET request is made to the parking-lots route', async function () {
  const res = await fetch(`${BASE_URL}/parking-lots`);
  lastStatus = res.status;
  lastHtml = await res.text();
});

// ── New Space ─────────────────────────────────────────────────────────────────

When('a GET request is made to the new-space route', async function () {
  const res = await fetch(`${BASE_URL}/new-space`);
  lastStatus = res.status;
  lastHtml = await res.text();
});

// ── Space Inventory ───────────────────────────────────────────────────────────

When('a GET request is made to the space-inventory route', async function () {
  const res = await fetch(`${BASE_URL}/space-inventory`);
  lastStatus = res.status;
  lastHtml = await res.text();
});

// ── Shared assertion ──────────────────────────────────────────────────────────

Then('the response is {int} and the page contains {string}', function (expectedStatus: number, expectedText: string) {
  assert.strictEqual(lastStatus, expectedStatus, `Expected HTTP ${expectedStatus}, got ${lastStatus}`);
  assert.ok(lastHtml.length > 200, 'Response body too short — page may not have rendered');
  const lower = lastHtml.toLowerCase();
  assert.ok(
    !lower.includes('application error') && !lower.includes('internal server error'),
    'Page contains an application error',
  );
  assert.ok(
    lastHtml.includes(expectedText),
    `Expected page to contain "${expectedText}" but it did not`,
  );
});
