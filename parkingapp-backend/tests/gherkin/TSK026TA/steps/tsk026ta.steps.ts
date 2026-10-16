import { strict as assert } from 'node:assert';
import { Given, When, Then, BeforeAll, AfterAll } from '@cucumber/cucumber';
import { spawn, ChildProcess } from 'node:child_process';
import * as http from 'node:http';
import * as path from 'node:path';

// parkingapp-backend/ is 4 directories above this steps file
// steps/ → TSK026TA/ → gherkin/ → tests/ → parkingapp-backend/
const APP_DIR = path.resolve(__dirname, '../../../..');
const PORT = 7263;

let serverProcess: ChildProcess | null = null;

interface StepResponse {
  statusCode: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

let lastResponse: StepResponse | null = null;

function makeRequest(options: {
  path: string;
  method?: string;
  headers?: http.OutgoingHttpHeaders;
}): Promise<StepResponse> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: 'localhost',
        port: PORT,
        path: options.path,
        method: options.method ?? 'GET',
        headers: options.headers ?? {},
      },
      (res) => {
        let body = '';
        res.on('data', (chunk: Buffer) => {
          body += chunk.toString();
        });
        res.on('end', () => {
          resolve({ statusCode: res.statusCode!, headers: res.headers, body });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

function waitForServer(retries = 30, delayMs = 200): Promise<void> {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const check = () => {
      makeRequest({ path: '/health' })
        .then((res) => {
          if (res.statusCode === 200) {
            resolve();
          } else if (attempts < retries) {
            attempts++;
            setTimeout(check, delayMs);
          } else {
            reject(new Error(`Server did not become ready (last status ${res.statusCode})`));
          }
        })
        .catch(() => {
          if (attempts < retries) {
            attempts++;
            setTimeout(check, delayMs);
          } else {
            reject(new Error('Server did not start within timeout'));
          }
        });
    };
    check();
  });
}

BeforeAll(async () => {
  serverProcess = spawn('node', ['dist/index.js'], {
    cwd: APP_DIR,
    env: {
      ...process.env,
      DATABASE_URL: 'postgres://localhost:5432/fake',
      JWT_ISSUER: 'test-issuer',
      JWT_AUDIENCE: 'test-audience',
      JWT_SECRET: 'test-secret-key-for-testing-purposes',
      JWT_ACCESS_TTL_SECONDS: '3600',
      CORS_ALLOWED_ORIGINS: 'http://localhost:6417',
      PORT: String(PORT),
      MOCK_INFRA: '1',
      NODE_ENV: 'test',
    },
    stdio: 'ignore',
  });

  serverProcess.on('error', (err) => {
    throw new Error(`Failed to start server: ${err.message}`);
  });

  await waitForServer();
});

AfterAll(async () => {
  if (serverProcess) {
    serverProcess.kill('SIGTERM');
    serverProcess = null;
    await new Promise<void>((resolve) => setTimeout(resolve, 200));
  }
});

Given('the backend service is running', async () => {
  const res = await makeRequest({ path: '/health' });
  assert.strictEqual(res.statusCode, 200, 'Backend health check failed');
});

When('a GET request is made to \\/health', async () => {
  lastResponse = await makeRequest({ path: '/health' });
});

When(
  'a GET request is made to \\/api\\/parking-spaces without an Authorization header',
  async () => {
    lastResponse = await makeRequest({ path: '/api/parking-spaces' });
  }
);

When(
  'an OPTIONS preflight request is made with Origin {string}',
  async (origin: string) => {
    lastResponse = await makeRequest({
      path: '/health',
      method: 'OPTIONS',
      headers: { Origin: origin },
    });
  }
);

Then('the response status is {int}', (expectedStatus: number) => {
  assert.ok(lastResponse, 'No response recorded');
  assert.strictEqual(
    lastResponse.statusCode,
    expectedStatus,
    `Expected status ${expectedStatus} but got ${lastResponse.statusCode}. Body: ${lastResponse.body}`
  );
});

Then('the response body contains {string}', (expectedContent: string) => {
  assert.ok(lastResponse, 'No response recorded');
  assert.ok(
    lastResponse.body.includes(expectedContent),
    `Expected body to contain "${expectedContent}" but got: ${lastResponse.body}`
  );
});

Then(
  'the response Access-Control-Allow-Origin header is {string}',
  (expectedOrigin: string) => {
    assert.ok(lastResponse, 'No response recorded');
    const headerValue = lastResponse.headers['access-control-allow-origin'];
    assert.strictEqual(
      headerValue,
      expectedOrigin,
      `Expected Access-Control-Allow-Origin "${expectedOrigin}" but got "${headerValue}"`
    );
  }
);
