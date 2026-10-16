import { strict as assert } from 'node:assert';
import { spawn, type ChildProcess } from 'node:child_process';
import { join } from 'node:path';
import { Given, When, Then, BeforeAll, AfterAll, setDefaultTimeout } from '@cucumber/cucumber';

setDefaultTimeout(30_000);

const PORT = 6417;
const BASE_URL = `http://localhost:${PORT}`;
// CWD when task runs is parkingapp-ui/ (Taskfile sets dir: parkingapp-ui)
const STANDALONE = join(process.cwd(), '.next/standalone/server.js');

let serverProcess: ChildProcess | null = null;
let html = '';
let lastStatus = 0;

async function isReady(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/login`);
    return res.ok;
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

  for (let i = 0; i < 15; i++) {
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

// ── Shared step ───────────────────────────────────────────────────────────────

Given('the app is running on port {int}', async function (_port: number) {
  const ready = await isReady();
  assert.ok(ready, `App is not responding on port ${PORT}`);
});

// ── Scenario 1 & 2: login page ────────────────────────────────────────────────

When('a GET request is made to the login page', async function () {
  const res = await fetch(`${BASE_URL}/login`);
  lastStatus = res.status;
  html = await res.text();
});

Then(
  'the HTML contains navigation links for Parking Spaces, Vehicle Entry, and Reservations',
  function () {
    assert.ok(html.includes('Parking Spaces'), 'Missing "Parking Spaces" in navigation HTML');
    assert.ok(html.includes('Vehicle Entry'), 'Missing "Vehicle Entry" in navigation HTML');
    assert.ok(html.includes('Reservations'), 'Missing "Reservations" in navigation HTML');
  },
);

Then('the HTML contains email input, password input, and a sign-in button', function () {
  const lower = html.toLowerCase();
  assert.ok(
    lower.includes('type="email"') || lower.includes("type='email'"),
    'Missing email input',
  );
  assert.ok(
    lower.includes('type="password"') || lower.includes("type='password'"),
    'Missing password input',
  );
  assert.ok(lower.includes('sign in') || lower.includes('signin'), 'Missing sign-in button text');
});

// ── Scenario 3: parking-spaces route ─────────────────────────────────────────

// Step text avoids '/' to prevent Cucumber Expression alternation-parse error (see cucumber.yaml gotchas)
When('a GET request is made to the parking-spaces route', async function () {
  const res = await fetch(`${BASE_URL}/parking-spaces`);
  lastStatus = res.status;
  html = await res.text();
});

Then('the response status is 200 and the page renders without error', function () {
  assert.strictEqual(lastStatus, 200, `Expected HTTP 200, got ${lastStatus}`);
  assert.ok(html.length > 200, 'Response body too short — page may not have rendered');
  const lower = html.toLowerCase();
  assert.ok(
    !lower.includes('application error') && !lower.includes('internal server error'),
    'Page contains an application error',
  );
});
