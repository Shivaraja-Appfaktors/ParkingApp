import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { Given, When, Then, setDefaultTimeout } from '@cucumber/cucumber';

setDefaultTimeout(30_000);

const PORT = 6417;
const BASE_URL = `http://localhost:${PORT}`;

let lastStatus = 0;
let lastBody = '';

// ── Version check ─────────────────────────────────────────────────────────────

Given('parkingapp-ui has next upgraded to 15.5.28', function () {
  // No-op: the precondition is the installed package itself
});

When('the installed package version of next is read', function () {
  const pkgPath = join(process.cwd(), 'node_modules/next/package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8')) as { version: string };
  lastBody = pkg.version;
});

Then('the version is exactly 15.5.28', function () {
  assert.strictEqual(lastBody, '15.5.28', `Expected next@15.5.28 but found next@${lastBody}`);
});

// ── App serving ───────────────────────────────────────────────────────────────

// Note: 'the app is running on port {int}' Given step is defined in TSK026T9 shared steps

When('a GET request is made to the app root', async function () {
  const res = await fetch(`${BASE_URL}/`);
  lastStatus = res.status;
  lastBody = await res.text();
});

Then('the response status is 200 and the page serves content', function () {
  assert.strictEqual(lastStatus, 200, `Expected HTTP 200 but got ${lastStatus}`);
  assert.ok(lastBody.length > 500, `Response body too short: ${lastBody.length} bytes`);
});

When('a GET request is made to the login page at port 6417', async function () {
  const res = await fetch(`${BASE_URL}/login`);
  lastStatus = res.status;
  lastBody = await res.text();
});

Then('the response status is 200 and the HTML contains a sign-in form', function () {
  assert.strictEqual(lastStatus, 200, `Expected HTTP 200 but got ${lastStatus}`);
  const hasForm =
    lastBody.includes('input') &&
    (lastBody.toLowerCase().includes('sign') || lastBody.toLowerCase().includes('login'));
  assert.ok(hasForm, 'Login page does not contain expected sign-in form elements');
});
