import { strict as assert } from 'node:assert';
import * as http from 'node:http';
import * as path from 'node:path';
import { spawn, ChildProcess } from 'node:child_process';
import { Given, When, Then, AfterAll } from '@cucumber/cucumber';

// steps/ → TSK02ID9/ → gherkin/ → tests/ → parkingapp-backend/
const APP_DIR = path.resolve(__dirname, '../../../..');
const TEST_PORT = 7265;

let serverProcess: ChildProcess | null = null;
let lastStatusCode = 0;
let lastBody = '';

function request(
  method: string,
  urlPath: string,
  body?: object
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : undefined;
    const req = http.request(
      {
        hostname: 'localhost',
        port: TEST_PORT,
        path: urlPath,
        method,
        headers: payload
          ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
          : {},
      },
      (res) => {
        let data = '';
        res.on('data', (chunk: string) => { data += chunk; });
        res.on('end', () => resolve({ status: res.statusCode!, body: data }));
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function waitForPort(retries = 30, delayMs = 200): Promise<void> {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const check = () => {
      request('GET', '/health')
        .then((r) => {
          if (r.status === 200) resolve();
          else if (attempts < retries) { attempts++; setTimeout(check, delayMs); }
          else reject(new Error(`Server on port ${TEST_PORT} never became ready`));
        })
        .catch(() => {
          if (attempts < retries) { attempts++; setTimeout(check, delayMs); }
          else reject(new Error(`Server on port ${TEST_PORT} did not start within timeout`));
        });
    };
    check();
  });
}

AfterAll(async () => {
  if (serverProcess) {
    serverProcess.kill('SIGTERM');
    serverProcess = null;
    await new Promise<void>((resolve) => setTimeout(resolve, 300));
  }
});

Given('the zod-upgraded backend is running with MOCK_INFRA enabled', async () => {
  if (serverProcess) return; // already running from a prior scenario
  serverProcess = spawn('node', ['dist/index.js'], {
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
  serverProcess.on('error', (err) => { throw new Error(`Failed to start backend: ${err.message}`); });
  await waitForPort();
});

When('a GET request is made to the health endpoint', async () => {
  const result = await request('GET', '/health');
  lastStatusCode = result.status;
  lastBody = result.body;
});

Then('the health response status is {int} and body contains status ok', (expectedStatus: number) => {
  assert.strictEqual(lastStatusCode, expectedStatus, `Expected ${expectedStatus} but got ${lastStatusCode}`);
  const parsed = JSON.parse(lastBody) as { status?: string };
  assert.strictEqual(parsed.status, 'ok', `Expected body.status to be 'ok' but got '${parsed.status}'`);
});

When('a POST request is sent to parking-lots with name {string}', async (name: string) => {
  const result = await request('POST', '/api/parking-lots', { name });
  lastStatusCode = result.status;
  lastBody = result.body;
});

Then('the parking-lots response status is {int}', (expectedStatus: number) => {
  assert.strictEqual(lastStatusCode, expectedStatus, `Expected ${expectedStatus} but got ${lastStatusCode}`);
});

When('a POST request is sent to parking-lots with an empty body', async () => {
  const result = await request('POST', '/api/parking-lots', {});
  lastStatusCode = result.status;
  lastBody = result.body;
});

Then('the parking-lots response status is {int} and body contains error', (expectedStatus: number) => {
  assert.strictEqual(lastStatusCode, expectedStatus, `Expected ${expectedStatus} but got ${lastStatusCode}`);
  const parsed = JSON.parse(lastBody) as { error?: string };
  assert.ok(parsed.error, `Expected response body to contain 'error' field but got: ${lastBody}`);
});
