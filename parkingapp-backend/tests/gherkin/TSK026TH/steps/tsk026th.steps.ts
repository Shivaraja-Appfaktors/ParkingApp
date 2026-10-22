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
let currentEntryId: string | null = null;

Before(async () => {
  lastResponse = null;
  currentSpaceId = null;
  currentEntryId = null;
  // Reset in-memory state between scenarios
  await apiRequest({ path: '/api/vehicle-entries/test-mock-reset', method: 'POST' }).catch(() => {});
  // Also reset space mock state by re-creating spaces fresh each scenario
});

function apiRequest(options: { path: string; method?: string; body?: unknown }): Promise<ApiResponse> {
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

async function createParkingLotAndSpace(): Promise<string> {
  const lotRes = await apiRequest({
    path: '/api/parking-lots',
    method: 'POST',
    body: { name: `VELot-${uuidv4().slice(0, 8)}` },
  });
  assert.strictEqual(lotRes.statusCode, 201, `Setup lot failed: ${lotRes.body}`);
  const lotId = (JSON.parse(lotRes.body) as { id: string }).id;

  const spaceRes = await apiRequest({
    path: '/api/parking-spaces',
    method: 'POST',
    body: { parkingLotId: lotId, spaceNumber: `S${uuidv4().slice(0, 4)}`, spaceType: 'Standard' },
  });
  assert.strictEqual(spaceRes.statusCode, 201, `Setup space failed: ${spaceRes.body}`);
  return (JSON.parse(spaceRes.body) as { id: string }).id;
}

// --- Given ---

Given('an available parking space exists for vehicle entry tests', async () => {
  currentSpaceId = await createParkingLotAndSpace();
});

Given('a vehicle entry is already open for license plate {string} in a parking space', async (plate: string) => {
  const spaceId = await createParkingLotAndSpace();
  const checkInRes = await apiRequest({
    path: '/api/vehicle-entries',
    method: 'POST',
    body: { licensePlate: plate, parkingSpaceId: spaceId },
  });
  assert.strictEqual(checkInRes.statusCode, 201, `Setup check-in failed: ${checkInRes.body}`);
  currentSpaceId = spaceId;
});

Given('an open vehicle entry exists for vehicle entry tests', async () => {
  const spaceId = await createParkingLotAndSpace();
  const checkInRes = await apiRequest({
    path: '/api/vehicle-entries',
    method: 'POST',
    body: { licensePlate: `PL${uuidv4().slice(0, 4).toUpperCase()}`, parkingSpaceId: spaceId },
  });
  assert.strictEqual(checkInRes.statusCode, 201, `Setup open entry failed: ${checkInRes.body}`);
  currentEntryId = (JSON.parse(checkInRes.body) as { id: string }).id;
});

Given('a closed vehicle entry exists for vehicle entry tests', async () => {
  const spaceId = await createParkingLotAndSpace();
  const checkInRes = await apiRequest({
    path: '/api/vehicle-entries',
    method: 'POST',
    body: { licensePlate: `PL${uuidv4().slice(0, 4).toUpperCase()}`, parkingSpaceId: spaceId },
  });
  assert.strictEqual(checkInRes.statusCode, 201, `Setup open entry failed: ${checkInRes.body}`);
  const entryId = (JSON.parse(checkInRes.body) as { id: string }).id;

  const checkOutRes = await apiRequest({
    path: `/api/vehicle-entries/${entryId}/check-out`,
    method: 'POST',
  });
  assert.strictEqual(checkOutRes.statusCode, 200, `Setup check-out failed: ${checkOutRes.body}`);
  currentEntryId = entryId;
});

// --- When ---

When('a POST request checks in a vehicle with a valid license plate to that space', async () => {
  assert.ok(currentSpaceId, 'No space ID from Given step');
  lastResponse = await apiRequest({
    path: '/api/vehicle-entries',
    method: 'POST',
    body: { licensePlate: `XY${uuidv4().slice(0, 4).toUpperCase()}`, parkingSpaceId: currentSpaceId },
  });
  if (lastResponse.statusCode === 201) {
    currentEntryId = (JSON.parse(lastResponse.body) as { id: string }).id;
  }
});

When('a POST request checks in vehicle with license plate {string} to any space', async (plate: string) => {
  // Use a new space (different from the already-occupied one)
  const newSpaceId = await createParkingLotAndSpace();
  lastResponse = await apiRequest({
    path: '/api/vehicle-entries',
    method: 'POST',
    body: { licensePlate: plate, parkingSpaceId: newSpaceId },
  });
});

When('a POST request checks out that vehicle entry', async () => {
  assert.ok(currentEntryId, 'No entry ID from Given step');
  lastResponse = await apiRequest({
    path: `/api/vehicle-entries/${currentEntryId}/check-out`,
    method: 'POST',
  });
});

// --- Then ---

Then('the vehicle entry API responds with status {int}', (expected: number) => {
  assert.ok(lastResponse, 'No response recorded');
  assert.strictEqual(
    lastResponse.statusCode,
    expected,
    `Expected ${expected} but got ${lastResponse.statusCode}. Body: ${lastResponse.body}`
  );
});

Then('the response body has entry status open with checkedInAt set', () => {
  assert.ok(lastResponse, 'No response recorded');
  const body = JSON.parse(lastResponse.body) as { status: string; checkedInAt: string; checkedOutAt: unknown };
  assert.strictEqual(body.status, 'open', `Expected status=open but got ${body.status}`);
  assert.ok(body.checkedInAt, 'Expected checkedInAt to be set');
  assert.strictEqual(body.checkedOutAt, null, 'Expected checkedOutAt to be null for open entry');
});

Then('the response body has entry status closed with checkedOutAt set', () => {
  assert.ok(lastResponse, 'No response recorded');
  const body = JSON.parse(lastResponse.body) as { status: string; checkedOutAt: string | null };
  assert.strictEqual(body.status, 'closed', `Expected status=closed but got ${body.status}`);
  assert.ok(body.checkedOutAt, 'Expected checkedOutAt to be set');
});
