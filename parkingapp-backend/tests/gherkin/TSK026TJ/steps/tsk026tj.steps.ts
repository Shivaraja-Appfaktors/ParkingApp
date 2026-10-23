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

Before(async () => {
  lastResponse = null;
  await apiRequest({ path: '/api/vehicle-entries/test-mock-reset', method: 'POST' }).catch(() => {});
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
    body: { name: `LSLot-${uuidv4().slice(0, 8)}` },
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

async function checkInVehicle(licensePlate: string): Promise<string> {
  const spaceId = await createParkingLotAndSpace();
  const res = await apiRequest({
    path: '/api/vehicle-entries',
    method: 'POST',
    body: { licensePlate, parkingSpaceId: spaceId },
  });
  assert.strictEqual(res.statusCode, 201, `Check-in failed for ${licensePlate}: ${res.body}`);
  return (JSON.parse(res.body) as { id: string }).id;
}

async function checkOutVehicle(entryId: string): Promise<void> {
  const res = await apiRequest({
    path: `/api/vehicle-entries/${entryId}/check-out`,
    method: 'POST',
  });
  assert.strictEqual(res.statusCode, 200, `Check-out failed: ${res.body}`);
}

// --- Given ---

Given('open and closed vehicle entries exist in the mock store', async () => {
  const openId = await checkInVehicle(`OP${uuidv4().slice(0, 4).toUpperCase()}`);
  const closedId = await checkInVehicle(`CL${uuidv4().slice(0, 4).toUpperCase()}`);
  await checkOutVehicle(closedId);
  // Verify both exist
  assert.ok(openId, 'open entry should be created');
  assert.ok(closedId, 'closed entry should be created');
});

Given('the vehicle entry list-search service is running', async () => {
  const res = await apiRequest({ path: '/health' });
  assert.strictEqual(res.statusCode, 200, 'Health check failed');
});

Given('a vehicle entry for plate {string} exists in the mock store', async (plate: string) => {
  await checkInVehicle(plate);
});

// --- When ---

When('the list endpoint is called with status filter {string}', async (status: string) => {
  lastResponse = await apiRequest({ path: `/api/vehicle-entries?status=${encodeURIComponent(status)}` });
});

When('the list endpoint is called with pageSize {int}', async (pageSize: number) => {
  lastResponse = await apiRequest({ path: `/api/vehicle-entries?pageSize=${pageSize}` });
});

When('the search endpoint is called with licensePlate {string}', async (plate: string) => {
  lastResponse = await apiRequest({
    path: `/api/vehicle-entries/search?licensePlate=${encodeURIComponent(plate)}`,
  });
});

When('the search endpoint is called with dateFrom after dateTo', async () => {
  const dateFrom = '2025-01-10T00:00:00Z';
  const dateTo = '2025-01-01T00:00:00Z';
  lastResponse = await apiRequest({
    path: `/api/vehicle-entries/search?dateFrom=${encodeURIComponent(dateFrom)}&dateTo=${encodeURIComponent(dateTo)}`,
  });
});

When('the get-by-id endpoint is called with a random non-existent uuid', async () => {
  lastResponse = await apiRequest({ path: `/api/vehicle-entries/${uuidv4()}` });
});

// --- Then ---

Then(
  'the list response is {int} and all returned entries have status {string}',
  (expectedStatus: number, expectedEntryStatus: string) => {
    assert.ok(lastResponse, 'No response recorded');
    assert.strictEqual(
      lastResponse.statusCode,
      expectedStatus,
      `Expected HTTP ${expectedStatus} but got ${lastResponse.statusCode}. Body: ${lastResponse.body}`
    );
    const body = JSON.parse(lastResponse.body) as { data: Array<{ status: string }> };
    assert.ok(Array.isArray(body.data), 'Expected response body to have a data array');
    assert.ok(body.data.length > 0, 'Expected at least one entry in the filtered result');
    for (const entry of body.data) {
      assert.strictEqual(
        entry.status,
        expectedEntryStatus,
        `Expected entry status "${expectedEntryStatus}" but got "${entry.status}"`
      );
    }
  }
);

Then('the list response is {int}', (expectedStatus: number) => {
  assert.ok(lastResponse, 'No response recorded');
  assert.strictEqual(
    lastResponse.statusCode,
    expectedStatus,
    `Expected HTTP ${expectedStatus} but got ${lastResponse.statusCode}. Body: ${lastResponse.body}`
  );
});

Then(
  'the search response is {int} and includes an entry for plate {string}',
  (expectedStatus: number, plate: string) => {
    assert.ok(lastResponse, 'No response recorded');
    assert.strictEqual(
      lastResponse.statusCode,
      expectedStatus,
      `Expected HTTP ${expectedStatus} but got ${lastResponse.statusCode}. Body: ${lastResponse.body}`
    );
    const body = JSON.parse(lastResponse.body) as { data: Array<{ licensePlate: string }> };
    assert.ok(Array.isArray(body.data), 'Expected response body to have a data array');
    const found = body.data.some((e) => e.licensePlate === plate.toUpperCase().trim());
    assert.ok(found, `Expected entry with plate "${plate}" in result. Got: ${JSON.stringify(body.data)}`);
  }
);

Then('the search response is {int}', (expectedStatus: number) => {
  assert.ok(lastResponse, 'No response recorded');
  assert.strictEqual(
    lastResponse.statusCode,
    expectedStatus,
    `Expected HTTP ${expectedStatus} but got ${lastResponse.statusCode}. Body: ${lastResponse.body}`
  );
});

Then('the get-by-id response is {int}', (expectedStatus: number) => {
  assert.ok(lastResponse, 'No response recorded');
  assert.strictEqual(
    lastResponse.statusCode,
    expectedStatus,
    `Expected HTTP ${expectedStatus} but got ${lastResponse.statusCode}. Body: ${lastResponse.body}`
  );
});
