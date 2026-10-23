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

async function isVehicleCheckInReady(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/vehicle-check-in`);
    return res.status < 500;
  } catch {
    return false;
  }
}

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

BeforeAll(async function () {
  if (await isVehicleCheckInReady()) return;

  serverProcess = spawn('node', [STANDALONE], {
    env: { ...process.env, PORT: String(PORT), HOSTNAME: '0.0.0.0', NODE_ENV: 'production' },
    stdio: 'pipe',
  });

  for (let i = 0; i < 20; i++) {
    await wait(1000);
    if (await isVehicleCheckInReady()) break;
  }
});

AfterAll(async function () {
  if (serverProcess) {
    serverProcess.kill('SIGTERM');
    serverProcess = null;
  }
});

Given('the vehicle-check-in app is running on port {int}', async function (_port: number) {
  const ready = await isVehicleCheckInReady();
  assert.ok(ready, `App is not responding on port ${PORT}`);
});

When('a GET request is made to the vehicle-check-in route', async function () {
  const res = await fetch(`${BASE_URL}/vehicle-check-in`);
  lastStatus = res.status;
  lastHtml = await res.text();
});

When('a GET request is made to the vehicle-entry-detail route', async function () {
  const res = await fetch(`${BASE_URL}/vehicle-entry-detail/00000000-0000-0000-0000-000000000001`);
  lastStatus = res.status;
  lastHtml = await res.text();
});

Then('the vehicle-check-in page returns {int} and contains {string}', function (expectedStatus: number, expectedText: string) {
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
