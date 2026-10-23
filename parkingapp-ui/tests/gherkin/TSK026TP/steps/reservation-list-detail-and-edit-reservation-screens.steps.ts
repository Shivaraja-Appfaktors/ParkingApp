import { strict as assert } from 'node:assert';
import { spawn, type ChildProcess } from 'node:child_process';
import { join } from 'node:path';
import { Given, When, Then, BeforeAll, AfterAll, setDefaultTimeout } from '@cucumber/cucumber';

setDefaultTimeout(60_000);

const PORT = 6417;
const BASE_URL = `http://localhost:${PORT}`;
const STANDALONE = join(process.cwd(), '.next/standalone/server.js');

let serverProcess: ChildProcess | null = null;
let lastStatus = 0;
let lastHtml = '';

async function isAppReady(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/reservation-list`);
    return res.status < 500;
  } catch {
    return false;
  }
}

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

BeforeAll(async function () {
  if (await isAppReady()) return;

  serverProcess = spawn('node', [STANDALONE], {
    env: { ...process.env, PORT: String(PORT), HOSTNAME: '0.0.0.0', NODE_ENV: 'production' },
    stdio: 'pipe',
  });

  for (let i = 0; i < 20; i++) {
    await wait(1000);
    if (await isAppReady()) break;
  }
});

AfterAll(async function () {
  if (serverProcess) {
    serverProcess.kill('SIGTERM');
    serverProcess = null;
  }
});

Given('the parkingapp-ui app is running on port {int}', async function (_port: number) {
  const ready = await isAppReady();
  assert.ok(ready, `App is not responding on port ${PORT}`);
});

When('a GET request is made to the reservation-list route', async function () {
  const res = await fetch(`${BASE_URL}/reservation-list`);
  lastStatus = res.status;
  lastHtml = await res.text();
});

When('a GET request is made to the edit-reservation route with id {string}', async function (reservationId: string) {
  const res = await fetch(`${BASE_URL}/edit-reservation/${reservationId}`);
  lastStatus = res.status;
  lastHtml = await res.text();
});

Then(
  'the reservation-list page returns {int} and contains {string}',
  function (expectedStatus: number, expectedText: string) {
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
  },
);

Then(
  'the edit-reservation page returns {int} and contains {string}',
  function (expectedStatus: number, expectedText: string) {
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
  },
);
