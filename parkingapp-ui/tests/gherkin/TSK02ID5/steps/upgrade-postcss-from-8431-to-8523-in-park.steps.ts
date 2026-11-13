import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Given, When, Then } from '@cucumber/cucumber';

let resolvedVersion = '';
let httpStatus = 0;
let responseHtml = '';

// ── Scenario 1: postcss version check ─────────────────────────────────────────

Given('the parkingapp-ui package-lock.json exists', function () {
  const lockPath = join(process.cwd(), 'package-lock.json');
  const content = readFileSync(lockPath, 'utf-8');
  const lock = JSON.parse(content) as Record<string, unknown>;
  const modules = lock['packages'] as Record<string, { version?: string }> | undefined;
  if (modules && modules['node_modules/postcss']) {
    resolvedVersion = modules['node_modules/postcss'].version ?? '';
  }
  assert.ok(resolvedVersion, 'Could not find postcss in node_modules section of package-lock.json');
});

When('the postcss resolved version is inspected', function () {
  // version already extracted in Given step
});

Then('the postcss resolved version is 8.5.23', function () {
  assert.strictEqual(resolvedVersion, '8.5.23', `Expected postcss 8.5.23 but found ${resolvedVersion}`);
});

// ── Scenario 2: UI serves HTML ─────────────────────────────────────────────────
// "Given the app is running on port {int}" is already defined in TSK026T9 steps —
// reusing it here to avoid Cucumber ambiguity error.

When('a GET request is made to the root page', async function () {
  const res = await fetch(`http://localhost:6417`);
  httpStatus = res.status;
  responseHtml = await res.text();
});

Then('the response status is 200 and contains HTML markup', function () {
  assert.strictEqual(httpStatus, 200, `Expected HTTP 200 but got ${httpStatus}`);
  assert.ok(
    responseHtml.includes('<html') || responseHtml.includes('<!DOCTYPE'),
    'Response does not contain HTML markup'
  );
});
