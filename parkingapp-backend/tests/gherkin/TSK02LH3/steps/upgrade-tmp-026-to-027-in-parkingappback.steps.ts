import { strict as assert } from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import { execSync } from 'node:child_process';
import { Given, When, Then } from '@cucumber/cucumber';

// steps/ → TSK02LH3/ → gherkin/ → tests/ → parkingapp-backend/
const APP_DIR = path.resolve(__dirname, '../../../..');

let tsk02lh3LockfileContent = '';
let tsk02lh3CompileExitCode = -1;

Given('the TSK02LH3 pnpm-lock.yaml is loaded', function () {
  const lockfilePath = path.join(APP_DIR, 'pnpm-lock.yaml');
  assert.ok(existsSync(lockfilePath), 'pnpm-lock.yaml should exist in parkingapp-backend/');
  tsk02lh3LockfileContent = readFileSync(lockfilePath, 'utf-8');
  assert.ok(tsk02lh3LockfileContent.length > 0, 'pnpm-lock.yaml should not be empty');
});

When('I scan the lock file for the vulnerable tmp version', function () {
  // assertion deferred to Then step
});

Then('tmp@0.2.6 should not appear in the lock file', function () {
  assert.ok(
    !tsk02lh3LockfileContent.includes('tmp@0.2.6'),
    'Found tmp@0.2.6 in pnpm-lock.yaml — upgrade to 0.2.7 did not complete'
  );
  assert.ok(
    tsk02lh3LockfileContent.includes('tmp@0.2.7'),
    'Expected tmp@0.2.7 to appear in pnpm-lock.yaml packages section'
  );
});

When('I check the lock file overrides section for tmp', function () {
  // assertion deferred to Then step
});

Then('tmp should be overridden to version 0.2.7', function () {
  assert.ok(
    /^overrides:/m.test(tsk02lh3LockfileContent),
    'Expected an overrides section in pnpm-lock.yaml'
  );
  assert.ok(
    /^\s+tmp:\s+0\.2\.7\s*$/m.test(tsk02lh3LockfileContent),
    'Expected "tmp: 0.2.7" in the overrides section of pnpm-lock.yaml'
  );
});

Given('the TSK02LH3 backend dependencies are installed', function () {
  const nodeModulesPath = path.join(APP_DIR, 'node_modules');
  assert.ok(
    existsSync(nodeModulesPath),
    'node_modules should exist in parkingapp-backend/ — run pnpm install first'
  );
});

When('I compile the TSK02LH3 backend TypeScript sources', function () {
  try {
    execSync('pnpm run build', { cwd: APP_DIR, stdio: 'pipe' });
    tsk02lh3CompileExitCode = 0;
  } catch (err: unknown) {
    const execErr = err as { status?: number; stderr?: Buffer };
    tsk02lh3CompileExitCode = execErr.status ?? 1;
  }
});

Then('the TypeScript compilation completes without errors for TSK02LH3', function () {
  assert.strictEqual(
    tsk02lh3CompileExitCode,
    0,
    `TypeScript compilation failed with exit code ${tsk02lh3CompileExitCode}`
  );
});
