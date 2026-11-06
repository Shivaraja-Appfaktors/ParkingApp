import { strict as assert } from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { spawn, ChildProcess } from 'node:child_process';
import { Given, When, Then, After } from '@cucumber/cucumber';

// parkingapp-backend/ is 4 directories above this steps file
// steps/ → TSK02IDB/ → gherkin/ → tests/ → parkingapp-backend/
const APP_DIR = path.resolve(__dirname, '../../../..');
const TEST_PORT = 7264;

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

Given('the parkingapp-backend pnpm-lock.yaml exists', () => {
  const lockfilePath = path.join(APP_DIR, 'pnpm-lock.yaml');
  assert.ok(existsSync(lockfilePath), 'pnpm-lock.yaml should exist in parkingapp-backend/');
});

When('I inspect the minimatch dependency entry', () => {
  // Assertion is deferred to the Then step — this step confirms intent only
});

Then('minimatch version 11.x is present in pnpm-lock.yaml with no 9.0.9', () => {
  const lockfilePath = path.join(APP_DIR, 'pnpm-lock.yaml');
  const content = readFileSync(lockfilePath, 'utf-8');
  assert.ok(
    /minimatch@11\.\d+\.\d+/.test(content),
    'Expected minimatch@11.x to appear in pnpm-lock.yaml'
  );
  assert.ok(
    !content.includes('minimatch@9.0.9'),
    'Found vulnerable minimatch@9.0.9 still in pnpm-lock.yaml'
  );
});

Given('minimatch has been upgraded to 11.x in the backend lockfile', () => {
  const lockfilePath = path.join(APP_DIR, 'pnpm-lock.yaml');
  const content = readFileSync(lockfilePath, 'utf-8');
  assert.ok(
    /minimatch@11\.\d+\.\d+/.test(content),
    'Precondition failed: minimatch@11.x not found in pnpm-lock.yaml'
  );
});

When('I start the backend service with the upgraded dependencies', async () => {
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

Then('the backend health endpoint responds with 200', () => {
  assert.strictEqual(
    lastStatusCode,
    200,
    `Expected health endpoint to respond with 200 but got ${lastStatusCode}`
  );
});
