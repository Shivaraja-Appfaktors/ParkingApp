import { strict as assert } from 'node:assert';
import { Given, When, Then, Before, BeforeAll, AfterAll } from '@cucumber/cucumber';
import { spawn, ChildProcess } from 'node:child_process';
import * as http from 'node:http';
import * as path from 'node:path';
import { v4 as uuidv4 } from 'uuid';

const APP_DIR = path.resolve(__dirname, '../../../..');
const PORT = 7263;

let ownedServerProcess: ChildProcess | null = null;

interface ApiResponse {
  statusCode: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

let lastResponse: ApiResponse | null = null;
let currentSpaceId: string | null = null;
let freeSpaceId: string | null = null;
let occupiedSpaceId: string | null = null;

Before(async () => {
  lastResponse = null;
  currentSpaceId = null;
  freeSpaceId = null;
  occupiedSpaceId = null;
});

function apiRequest(options: {
  path: string;
  method?: string;
  body?: unknown;
  query?: Record<string, string>;
}): Promise<ApiResponse> {
  return new Promise((resolve, reject) => {
    const bodyStr = options.body !== undefined ? JSON.stringify(options.body) : undefined;
    let urlPath = options.path;
    if (options.query) {
      const params = new URLSearchParams(options.query).toString();
      urlPath = `${urlPath}?${params}`;
    }
    const req = http.request(
      {
        hostname: 'localhost',
        port: PORT,
        path: urlPath,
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
      apiRequest({ path: '/health' })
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
});

async function createLotAndSpace(spaceType = 'Standard'): Promise<string> {
  const lotRes = await apiRequest({
    path: '/api/parking-lots',
    method: 'POST',
    body: { name: `Lot-${uuidv4().slice(0, 8)}` },
  });
  assert.strictEqual(lotRes.statusCode, 201, `Setup lot failed: ${lotRes.body}`);
  const lotId = (JSON.parse(lotRes.body) as { id: string }).id;

  const spaceRes = await apiRequest({
    path: '/api/parking-spaces',
    method: 'POST',
    body: { parkingLotId: lotId, spaceNumber: `S${uuidv4().slice(0, 4)}`, spaceType },
  });
  assert.strictEqual(spaceRes.statusCode, 201, `Setup space failed: ${spaceRes.body}`);
  return (JSON.parse(spaceRes.body) as { id: string }).id;
}

// --- Given ---

Given('parking spaces exist with statuses Free and Occupied', async () => {
  freeSpaceId = await createLotAndSpace('Standard');
  occupiedSpaceId = await createLotAndSpace('Compact');
  // Change occupiedSpaceId to Occupied via the test-mock-set-occupied hook
  const setOccupied = await apiRequest({
    path: `/api/parking-spaces/test-mock-set-occupied/${occupiedSpaceId}`,
    method: 'POST',
  });
  assert.strictEqual(setOccupied.statusCode, 200, `Failed to set space Occupied: ${setOccupied.body}`);
});

Given('a parking space exists and is inactive', async () => {
  currentSpaceId = await createLotAndSpace();
  const deactivate = await apiRequest({
    path: `/api/parking-spaces/${currentSpaceId}/deactivate`,
    method: 'POST',
  });
  assert.strictEqual(deactivate.statusCode, 200, `Failed to deactivate space: ${deactivate.body}`);
});

Given('an existing parking space for status change', async () => {
  currentSpaceId = await createLotAndSpace();
});

Given('no parking space exists with the unknown ID', () => {
  currentSpaceId = uuidv4();
});

// --- When ---

When('GET \\/parking-spaces is called with status filter Free', async () => {
  lastResponse = await apiRequest({
    path: '/api/parking-spaces',
    query: { status: 'Free' },
  });
});

When('the change-status endpoint is called for the inactive space with status Reserved', async () => {
  assert.ok(currentSpaceId, 'No space ID set in Given step');
  lastResponse = await apiRequest({
    path: `/api/parking-spaces/${currentSpaceId}/status`,
    method: 'PUT',
    body: { status: 'Reserved' },
  });
});

When('the change-status endpoint is called with an invalid status blocked', async () => {
  assert.ok(currentSpaceId, 'No space ID set in Given step');
  lastResponse = await apiRequest({
    path: `/api/parking-spaces/${currentSpaceId}/status`,
    method: 'PUT',
    body: { status: 'blocked' },
  });
});

When('the change-status endpoint is called for the unknown space ID with status Free', async () => {
  assert.ok(currentSpaceId, 'No space ID set in Given step');
  lastResponse = await apiRequest({
    path: `/api/parking-spaces/${currentSpaceId}/status`,
    method: 'PUT',
    body: { status: 'Free' },
  });
});

// --- Then ---

Then('the list response is 200 and contains only Free spaces', () => {
  assert.ok(lastResponse, 'No response recorded');
  assert.strictEqual(
    lastResponse.statusCode,
    200,
    `Expected 200 but got ${lastResponse.statusCode}. Body: ${lastResponse.body}`
  );
  const body = JSON.parse(lastResponse.body) as { data: Array<{ id: string; status: string }> };
  assert.ok(Array.isArray(body.data), 'Expected response.data to be an array');
  assert.ok(body.data.length > 0, 'Expected at least one Free space in the list');
  for (const space of body.data) {
    assert.strictEqual(space.status, 'Free', `Expected all spaces to have status Free but got ${space.status} for id ${space.id}`);
  }
  assert.ok(
    freeSpaceId && body.data.some((s) => s.id === freeSpaceId),
    `Expected Free space ${freeSpaceId} to appear in the filtered result`
  );
  assert.ok(
    !occupiedSpaceId || !body.data.some((s) => s.id === occupiedSpaceId),
    `Expected Occupied space ${occupiedSpaceId} to be excluded from Free filter result`
  );
});

Then('the space status API responds with status {int}', (expected: number) => {
  assert.ok(lastResponse, 'No response recorded');
  assert.strictEqual(
    lastResponse.statusCode,
    expected,
    `Expected HTTP ${expected} but got ${lastResponse.statusCode}. Body: ${lastResponse.body}`
  );
});
