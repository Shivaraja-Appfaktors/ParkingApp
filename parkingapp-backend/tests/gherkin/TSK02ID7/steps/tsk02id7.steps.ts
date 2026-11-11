import { strict as assert } from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { spawn, ChildProcess } from 'node:child_process';
import { Given, When, Then, After } from '@cucumber/cucumber';

// steps/ → TSK02ID7/ → gherkin/ → tests/ → parkingapp-backend/
const APP_DIR = path.resolve(__dirname, '../../../..');
const TEST_PORT = 7266;

let uuidUpgradeServer: ChildProcess | null = null;
let uuidHealthStatus = 0;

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
  if (uuidUpgradeServer) {
    uuidUpgradeServer.kill('SIGTERM');
    uuidUpgradeServer = null;
    await new Promise<void>((resolve) => setTimeout(resolve, 300));
  }
});

Given('the backend pnpm-lock.yaml is available for uuid inspection', () => {
  const lockfilePath = path.join(APP_DIR, 'pnpm-lock.yaml');
  assert.ok(existsSync(lockfilePath), 'pnpm-lock.yaml should exist in parkingapp-backend/');
});

When('I check the uuid package entries in pnpm-lock.yaml', () => {
  // Assertion is deferred to the Then step — this step confirms intent only
});

Then('uuid version 11.x is listed in pnpm-lock.yaml and 9.0.1 and 10.0.0 are absent', () => {
  const lockfilePath = path.join(APP_DIR, 'pnpm-lock.yaml');
  const content = readFileSync(lockfilePath, 'utf-8');
  assert.ok(
    /uuid@11\.\d+\.\d+/.test(content),
    'Expected uuid@11.x to appear in pnpm-lock.yaml'
  );
  // Match only the uuid runtime package entries (two-space indent), not @types/uuid lines
  assert.ok(
    !/\n  uuid@9\.\d+\.\d+:/.test(content),
    'Found vulnerable uuid@9.x still in pnpm-lock.yaml'
  );
  assert.ok(
    !/\n  uuid@10\.\d+\.\d+:/.test(content),
    'Found vulnerable uuid@10.x still in pnpm-lock.yaml'
  );
});

Given('uuid 11.x has been installed in the backend dependencies', () => {
  const lockfilePath = path.join(APP_DIR, 'pnpm-lock.yaml');
  const content = readFileSync(lockfilePath, 'utf-8');
  assert.ok(
    /uuid@11\.\d+\.\d+/.test(content),
    'Precondition failed: uuid@11.x not found in pnpm-lock.yaml'
  );
});

When('I launch the backend after the uuid upgrade', async () => {
  uuidUpgradeServer = spawn('node', ['dist/index.js'], {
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

  uuidUpgradeServer.on('error', (err) => {
    throw new Error(`Failed to start backend: ${err.message}`);
  });

  await waitForPort(TEST_PORT);
  const result = await makeHttpRequest(TEST_PORT, '/health');
  uuidHealthStatus = result.status;
});

Then('the health endpoint returns 200 confirming uuid compatibility', () => {
  assert.strictEqual(
    uuidHealthStatus,
    200,
    `Expected health endpoint to respond with 200 but got ${uuidHealthStatus}`
  );
});
