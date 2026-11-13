import { strict as assert } from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { spawn, ChildProcess } from 'node:child_process';
import { Given, When, Then, After } from '@cucumber/cucumber';

// parkingapp-backend/ is 4 directories above this steps file
// steps/ → TSK02ID8/ → gherkin/ → tests/ → parkingapp-backend/
const APP_DIR = path.resolve(__dirname, '../../../..');
const TEST_PORT = 7265;

let bpServerProcess: ChildProcess | null = null;
let bpLastStatusCode = 0;

function bpHttpRequest(port: number, urlPath: string): Promise<{ status: number }> {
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

function bpWaitForPort(port: number, retries = 30, delayMs = 200): Promise<void> {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const check = () => {
      bpHttpRequest(port, '/health')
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
  if (bpServerProcess) {
    bpServerProcess.kill('SIGTERM');
    bpServerProcess = null;
    await new Promise<void>((resolve) => setTimeout(resolve, 300));
  }
});

Given('the parkingapp-backend pnpm-lock.yaml exists for body-parser upgrade', () => {
  const lockfilePath = path.join(APP_DIR, 'pnpm-lock.yaml');
  assert.ok(existsSync(lockfilePath), 'pnpm-lock.yaml should exist in parkingapp-backend/');
});

When('I inspect the body-parser dependency entry in the lockfile', () => {
  // Assertion is deferred to the Then step — this step confirms intent only
});

Then('body-parser 1.20.9 is present in pnpm-lock.yaml with no 1.20.8', () => {
  const lockfilePath = path.join(APP_DIR, 'pnpm-lock.yaml');
  const content = readFileSync(lockfilePath, 'utf-8');
  assert.ok(
    /body-parser@1\.20\.9/.test(content),
    'Expected body-parser@1.20.9 to appear in pnpm-lock.yaml'
  );
  assert.ok(
    !content.includes('body-parser@1.20.8'),
    'Found vulnerable body-parser@1.20.8 still in pnpm-lock.yaml'
  );
});

Given('body-parser has been upgraded to 1.20.9 in the backend lockfile', () => {
  const lockfilePath = path.join(APP_DIR, 'pnpm-lock.yaml');
  const content = readFileSync(lockfilePath, 'utf-8');
  assert.ok(
    /body-parser@1\.20\.9/.test(content),
    'Precondition failed: body-parser@1.20.9 not found in pnpm-lock.yaml'
  );
});

When('I start the backend service after body-parser upgrade', async () => {
  bpServerProcess = spawn('node', ['dist/index.js'], {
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

  bpServerProcess.on('error', (err) => {
    throw new Error(`Failed to start backend: ${err.message}`);
  });

  await bpWaitForPort(TEST_PORT);
  const result = await bpHttpRequest(TEST_PORT, '/health');
  bpLastStatusCode = result.status;
});

Then('the backend health endpoint responds 200 after body-parser upgrade', () => {
  assert.strictEqual(
    bpLastStatusCode,
    200,
    `Expected health endpoint to respond with 200 but got ${bpLastStatusCode}`
  );
});
