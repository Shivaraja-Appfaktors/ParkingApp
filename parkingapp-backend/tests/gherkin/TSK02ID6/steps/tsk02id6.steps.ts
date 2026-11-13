import { strict as assert } from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { spawn, ChildProcess } from 'node:child_process';
import { Given, When, Then, After } from '@cucumber/cucumber';

// parkingapp-backend/ is 4 directories above this steps file
// steps/ → TSK02ID6/ → gherkin/ → tests/ → parkingapp-backend/
const APP_DIR = path.resolve(__dirname, '../../../..');
const REPO_ROOT = path.resolve(APP_DIR, '..');
const TEST_PORT = 7267;

let upgradeServerProcess: ChildProcess | null = null;
let lastStatusCode = 0;

function makeHttpRequest(port: number, urlPath: string): Promise<{ status: number }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { hostname: 'localhost', port, path: urlPath, method: 'GET' },
      (res) => {
        res.resume();
        resolve({ status: res.statusCode! });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

function waitForPort(port: number, retries = 30, delayMs = 200): Promise<void> {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const check = () => {
      makeHttpRequest(port, '/health')
        .then((r) => {
          if (r.status === 200) {
            resolve();
          } else if (attempts < retries) {
            attempts++;
            setTimeout(check, delayMs);
          } else {
            reject(new Error(`Server on port ${port} did not become ready`));
          }
        })
        .catch(() => {
          if (attempts < retries) {
            attempts++;
            setTimeout(check, delayMs);
          } else {
            reject(new Error(`Server on port ${port} did not start within timeout`));
          }
        });
    };
    check();
  });
}

After(async () => {
  if (upgradeServerProcess) {
    upgradeServerProcess.kill('SIGTERM');
    upgradeServerProcess = null;
    await new Promise<void>((resolve) => setTimeout(resolve, 300));
  }
});

// ── Backend lockfile checks ─────────────────────────────────────────────────

Given('the parkingapp-backend pnpm-lock.yaml exists for the tmp upgrade check', () => {
  const lockfilePath = path.join(APP_DIR, 'pnpm-lock.yaml');
  assert.ok(existsSync(lockfilePath), 'pnpm-lock.yaml should exist in parkingapp-backend/');
});

When('I inspect the tmp dependency entry in the backend lockfile', () => {
  // Assertion is deferred to the Then step
});

Then('tmp version 0.2.6 or higher is present in pnpm-lock.yaml with no vulnerable 0.2.3', () => {
  const lockfilePath = path.join(APP_DIR, 'pnpm-lock.yaml');
  const content = readFileSync(lockfilePath, 'utf-8');
  assert.ok(
    /tmp@0\.2\.[6-9]/.test(content) || /tmp@0\.[3-9]/.test(content) || /tmp@[1-9]/.test(content),
    'Expected tmp@0.2.6 or higher to appear in pnpm-lock.yaml'
  );
  assert.ok(
    !content.includes('tmp@0.2.3'),
    'Found vulnerable tmp@0.2.3 still in pnpm-lock.yaml'
  );
});

// ── Backend startup check ───────────────────────────────────────────────────

Given('tmp has been upgraded to 0.2.6 in the backend pnpm lockfile', () => {
  const lockfilePath = path.join(APP_DIR, 'pnpm-lock.yaml');
  const content = readFileSync(lockfilePath, 'utf-8');
  assert.ok(
    !content.includes('tmp@0.2.3'),
    'Precondition failed: tmp@0.2.3 still found in pnpm-lock.yaml'
  );
});

When('I start the backend service after the tmp dependency upgrade', async () => {
  upgradeServerProcess = spawn('node', ['dist/index.js'], {
    cwd: APP_DIR,
    env: {
      ...process.env,
      DATABASE_URL: 'postgres://localhost:5432/fake',
      JWT_ISSUER: 'test-issuer',
      JWT_AUDIENCE: 'test-audience',
      JWT_SECRET: 'test-secret-key-for-testing-purposes',
      JWT_ACCESS_TTL_SECONDS: '3600',
      MOCK_INFRA: '1',
      NODE_ENV: 'test',
      PORT: String(TEST_PORT),
    },
    stdio: 'ignore',
  });

  upgradeServerProcess.on('error', (err) => {
    throw new Error(`Failed to start backend: ${err.message}`);
  });

  await waitForPort(TEST_PORT);
  const result = await makeHttpRequest(TEST_PORT, '/health');
  lastStatusCode = result.status;
});

Then('the backend health endpoint responds with status 200 after tmp upgrade', () => {
  assert.strictEqual(
    lastStatusCode,
    200,
    `Expected health endpoint to respond with 200 but got ${lastStatusCode}`
  );
});

// ── UI lockfile checks ──────────────────────────────────────────────────────

Given('the parkingapp-ui package-lock.json exists for the tmp upgrade check', () => {
  const lockfilePath = path.join(REPO_ROOT, 'parkingapp-ui', 'package-lock.json');
  assert.ok(existsSync(lockfilePath), 'package-lock.json should exist in parkingapp-ui/');
});

When('I inspect the tmp dependency in the UI package-lock.json', () => {
  // Assertion is deferred to the Then step
});

Then(
  'tmp version 0.2.6 or higher is resolved in the UI package-lock.json with no vulnerable 0.2.3',
  () => {
    const lockfilePath = path.join(REPO_ROOT, 'parkingapp-ui', 'package-lock.json');
    const lockfile = JSON.parse(readFileSync(lockfilePath, 'utf-8')) as {
      packages: Record<string, { version: string }>;
    };

    const tmpPkg = lockfile.packages['node_modules/tmp'];
    assert.ok(tmpPkg, 'node_modules/tmp entry should exist in package-lock.json packages');

    const [major, minor, patch] = tmpPkg.version.split('.').map(Number);
    const isAtLeast026 =
      major > 0 ||
      (major === 0 && minor > 2) ||
      (major === 0 && minor === 2 && patch >= 6);
    assert.ok(
      isAtLeast026,
      `Expected tmp >= 0.2.6 in package-lock.json but got ${tmpPkg.version}`
    );
  }
);
