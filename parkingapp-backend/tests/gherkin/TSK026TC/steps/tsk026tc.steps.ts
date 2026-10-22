import { strict as assert } from 'node:assert';
import { Given, When, Then, Before, BeforeAll, AfterAll } from '@cucumber/cucumber';
import { spawn, ChildProcess } from 'node:child_process';
import * as http from 'node:http';
import * as path from 'node:path';
import { v4 as uuidv4 } from 'uuid';

// TSK026TA's BeforeAll also runs (global step glob), so we check first before starting
const APP_DIR = path.resolve(__dirname, '../../../..');
const PORT = 7263;

let ownedServerProcess: ChildProcess | null = null;

interface PSMResponse {
  statusCode: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

let psmLastResponse: PSMResponse | null = null;
let psmLotId: string | null = null;
let psmSpaceId: string | null = null;

Before(() => {
  psmLastResponse = null;
  psmLotId = null;
  psmSpaceId = null;
});

function psmRequest(options: {
  path: string;
  method?: string;
  body?: unknown;
}): Promise<PSMResponse> {
  return new Promise((resolve, reject) => {
    const bodyStr = options.body !== undefined ? JSON.stringify(options.body) : undefined;
    const req = http.request(
      {
        hostname: 'localhost',
        port: PORT,
        path: options.path,
        method: options.method ?? 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(bodyStr ? { 'Content-Length': Buffer.byteLength(bodyStr) } : {}),
        },
      },
      (res) => {
        let body = '';
        res.on('data', (chunk: Buffer) => { body += chunk.toString(); });
        res.on('end', () => resolve({ statusCode: res.statusCode!, headers: res.headers, body }));
      }
    );
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

function isServerRunning(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.request(
      { hostname: 'localhost', port: PORT, path: '/health', method: 'GET' },
      (res) => resolve(res.statusCode === 200)
    );
    req.on('error', () => resolve(false));
    req.end();
  });
}

function waitForServer(retries = 40, delayMs = 250): Promise<void> {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const check = () => {
      psmRequest({ path: '/health' })
        .then((res) => {
          if (res.statusCode === 200) resolve();
          else if (attempts < retries) { attempts++; setTimeout(check, delayMs); }
          else reject(new Error(`Server not ready (last status ${res.statusCode})`));
        })
        .catch(() => {
          if (attempts < retries) { attempts++; setTimeout(check, delayMs); }
          else reject(new Error('Server did not start'));
        });
    };
    check();
  });
}

BeforeAll(async () => {
  // Idempotent: if TSK026TA's BeforeAll already started the server, reuse it
  if (await isServerRunning()) return;

  ownedServerProcess = spawn('node', ['dist/index.js'], {
    cwd: APP_DIR,
    env: {
      ...process.env,
      DATABASE_URL: 'postgres://mock:mock@localhost:5432/mock',
      JWT_SECRET: 'test-secret-32-chars-minimum-length',
      JWT_ISSUER: 'parkingapp',
      JWT_AUDIENCE: 'parkingapp',
      JWT_ACCESS_TTL_SECONDS: '3600',
      CORS_ALLOWED_ORIGINS: 'http://localhost:6417',
      PORT: String(PORT),
      MOCK_INFRA: '1',
      NODE_ENV: 'test',
    },
    stdio: 'ignore',
  });

  ownedServerProcess.on('error', (err) => {
    throw new Error(`Failed to start server: ${err.message}`);
  });

  await waitForServer();
});

AfterAll(async () => {
  if (ownedServerProcess) {
    ownedServerProcess.kill('SIGTERM');
    ownedServerProcess = null;
    await new Promise<void>((resolve) => setTimeout(resolve, 200));
  }
  // If server was started by TSK026TA's BeforeAll, its AfterAll will shut it down
});

// --- Given ---

Given('a parking lot exists for space management tests', async () => {
  const res = await psmRequest({
    path: '/api/parking-lots',
    method: 'POST',
    body: { name: `Lot-${uuidv4().slice(0, 8)}` },
  });
  assert.strictEqual(res.statusCode, 201, `Setup lot failed: ${res.statusCode} ${res.body}`);
  psmLotId = (JSON.parse(res.body) as { id: string }).id;
});

Given('a parking lot named {string} exists for space management tests', async (name: string) => {
  const res = await psmRequest({
    path: '/api/parking-lots',
    method: 'POST',
    body: { name },
  });
  assert.strictEqual(res.statusCode, 201, `Setup lot failed: ${res.statusCode} ${res.body}`);
  psmLotId = (JSON.parse(res.body) as { id: string }).id;
});

Given('an Occupied parking space exists for space management tests', async () => {
  const lotRes = await psmRequest({
    path: '/api/parking-lots',
    method: 'POST',
    body: { name: `OccLot-${uuidv4().slice(0, 8)}` },
  });
  assert.strictEqual(lotRes.statusCode, 201, `Setup lot failed: ${lotRes.body}`);
  const lotId = (JSON.parse(lotRes.body) as { id: string }).id;

  const spaceRes = await psmRequest({
    path: '/api/parking-spaces',
    method: 'POST',
    body: { parkingLotId: lotId, spaceNumber: 'A1', spaceType: 'Standard' },
  });
  assert.strictEqual(spaceRes.statusCode, 201, `Setup space failed: ${spaceRes.body}`);
  psmSpaceId = (JSON.parse(spaceRes.body) as { id: string }).id;

  const patchRes = await psmRequest({
    path: `/api/parking-spaces/test-mock-set-occupied/${psmSpaceId}`,
    method: 'POST',
  });
  assert.strictEqual(patchRes.statusCode, 200, `Mock set-occupied hook failed: ${patchRes.statusCode} ${patchRes.body}`);
});

Given('two parking lots exist for space management tests', async () => {
  for (const name of [`LotA-${uuidv4().slice(0, 6)}`, `LotB-${uuidv4().slice(0, 6)}`]) {
    const res = await psmRequest({ path: '/api/parking-lots', method: 'POST', body: { name } });
    assert.strictEqual(res.statusCode, 201, `Failed to create lot "${name}": ${res.body}`);
  }
});

// --- When ---

When('a POST request creates a parking space in that lot', async () => {
  assert.ok(psmLotId, 'No lot ID from Given step');
  psmLastResponse = await psmRequest({
    path: '/api/parking-spaces',
    method: 'POST',
    body: { parkingLotId: psmLotId, spaceNumber: 'B1', spaceType: 'Standard' },
  });
});

When('a POST request creates a parking lot named {string}', async (name: string) => {
  psmLastResponse = await psmRequest({
    path: '/api/parking-lots',
    method: 'POST',
    body: { name },
  });
});

When('a POST request deactivates that parking space', async () => {
  assert.ok(psmSpaceId, 'No space ID from Given step');
  psmLastResponse = await psmRequest({
    path: `/api/parking-spaces/${psmSpaceId}/deactivate`,
    method: 'POST',
  });
});

When('a GET request lists all parking lots', async () => {
  psmLastResponse = await psmRequest({ path: '/api/parking-lots' });
});

// --- Then ---

Then('the parking management API responds with status {int}', (expected: number) => {
  assert.ok(psmLastResponse, 'No response recorded for parking management scenario');
  assert.strictEqual(
    psmLastResponse.statusCode,
    expected,
    `Expected ${expected} but got ${psmLastResponse.statusCode}. Body: ${psmLastResponse.body}`
  );
});

Then('the created parking space is active with status Free', () => {
  assert.ok(psmLastResponse, 'No response recorded');
  const body = JSON.parse(psmLastResponse.body) as { active: boolean; status: string };
  assert.strictEqual(body.active, true, `Expected active=true but got ${String(body.active)}`);
  assert.strictEqual(body.status, 'Free', `Expected status=Free but got ${body.status}`);
});

Then('the response body includes at least two parking lots', () => {
  assert.ok(psmLastResponse, 'No response recorded');
  const body = JSON.parse(psmLastResponse.body) as { data: unknown[] };
  assert.ok(Array.isArray(body.data), 'Expected response.data to be an array');
  assert.ok(body.data.length >= 2, `Expected at least 2 lots but got ${body.data.length}`);
});
