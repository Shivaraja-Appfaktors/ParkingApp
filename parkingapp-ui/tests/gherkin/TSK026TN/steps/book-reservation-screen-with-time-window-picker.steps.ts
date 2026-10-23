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

async function isBookReservationReady(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/book-reservation`);
    return res.status < 500;
  } catch {
    return false;
  }
}

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

BeforeAll(async function () {
  if (await isBookReservationReady()) return;

  serverProcess = spawn('node', [STANDALONE], {
    env: { ...process.env, PORT: String(PORT), HOSTNAME: '0.0.0.0', NODE_ENV: 'production' },
    stdio: 'pipe',
  });

  for (let i = 0; i < 20; i++) {
    await wait(1000);
    if (await isBookReservationReady()) break;
  }
});

AfterAll(async function () {
  if (serverProcess) {
    serverProcess.kill('SIGTERM');
    serverProcess = null;
  }
});

Given('the book-reservation app is running on port {int}', async function (_port: number) {
  const ready = await isBookReservationReady();
  assert.ok(ready, `App is not responding on port ${PORT}`);
});

When('a GET request is made to the book-reservation route', async function () {
  const res = await fetch(`${BASE_URL}/book-reservation`);
  lastStatus = res.status;
  lastHtml = await res.text();
});

Then(
  'the book-reservation page returns {int} and contains {string}',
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
