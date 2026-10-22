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
let reservedStartTime: Date | null = null;
let reservedEndTime: Date | null = null;

Before(async () => {
  lastResponse = null;
  currentSpaceId = null;
  reservedStartTime = null;
  reservedEndTime = null;
  await apiRequest({ path: '/api/reservations/test-mock-reset', method: 'POST' }).catch(() => {});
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

async function createParkingLotAndSpace(): Promise<string> {
  const lotRes = await apiRequest({
    path: '/api/parking-lots',
    method: 'POST',
    body: { name: `ResLot-${uuidv4().slice(0, 8)}` },
  });
  assert.strictEqual(lotRes.statusCode, 201, `Setup lot failed: ${lotRes.body}`);
  const lotId = (JSON.parse(lotRes.body) as { id: string }).id;

  const spaceRes = await apiRequest({
    path: '/api/parking-spaces',
    method: 'POST',
    body: { parkingLotId: lotId, spaceNumber: `R${uuidv4().slice(0, 4)}`, spaceType: 'Standard' },
  });
  assert.strictEqual(spaceRes.statusCode, 201, `Setup space failed: ${spaceRes.body}`);
  return (JSON.parse(spaceRes.body) as { id: string }).id;
}

function futureTimes(offsetHours = 24, durationHours = 2): { start: Date; end: Date } {
  const start = new Date(Date.now() + offsetHours * 3600 * 1000);
  const end = new Date(start.getTime() + durationHours * 3600 * 1000);
  return { start, end };
}

// --- Given ---

Given('an active parking space exists for reservation tests', async () => {
  currentSpaceId = await createParkingLotAndSpace();
});

Given('no precondition is needed for past-window validation', () => {
  // no setup required
});

Given('an active parking space has an active reservation for a future time window', async () => {
  currentSpaceId = await createParkingLotAndSpace();
  const { start, end } = futureTimes(48, 2);
  reservedStartTime = start;
  reservedEndTime = end;

  const bookRes = await apiRequest({
    path: '/api/reservations',
    method: 'POST',
    body: {
      parkingSpaceId: currentSpaceId,
      licensePlate: 'SETUP001',
      startTime: start.toISOString(),
      endTime: end.toISOString(),
    },
  });
  assert.strictEqual(bookRes.statusCode, 201, `Setup reservation failed: ${bookRes.body}`);
});

// --- When ---

When('the reservations endpoint is called with a valid future time window and license plate', async () => {
  assert.ok(currentSpaceId, 'No space ID from Given step');
  const { start, end } = futureTimes(72, 2);
  lastResponse = await apiRequest({
    path: '/api/reservations',
    method: 'POST',
    body: {
      parkingSpaceId: currentSpaceId,
      licensePlate: `PL${uuidv4().slice(0, 4).toUpperCase()}`,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
    },
  });
});

When('the reservations endpoint is called with startTime in the past', async () => {
  const pastStart = new Date(Date.now() - 2 * 3600 * 1000);
  const pastEnd = new Date(Date.now() - 1 * 3600 * 1000);
  lastResponse = await apiRequest({
    path: '/api/reservations',
    method: 'POST',
    body: {
      parkingSpaceId: uuidv4(),
      licensePlate: 'PAST001',
      startTime: pastStart.toISOString(),
      endTime: pastEnd.toISOString(),
    },
  });
});

When('the reservations endpoint is called for the same space with an overlapping window', async () => {
  assert.ok(currentSpaceId, 'No space ID from Given step');
  assert.ok(reservedStartTime && reservedEndTime, 'No reserved time window from Given step');
  const overlapStart = new Date(reservedStartTime.getTime() + 30 * 60 * 1000);
  const overlapEnd = new Date(reservedEndTime.getTime() + 30 * 60 * 1000);
  lastResponse = await apiRequest({
    path: '/api/reservations',
    method: 'POST',
    body: {
      parkingSpaceId: currentSpaceId,
      licensePlate: 'OVERLAP1',
      startTime: overlapStart.toISOString(),
      endTime: overlapEnd.toISOString(),
    },
  });
});

When('the available-spaces endpoint is queried for that same time window', async () => {
  assert.ok(reservedStartTime && reservedEndTime, 'No reserved time window from Given step');
  lastResponse = await apiRequest({
    path: '/api/available-spaces',
    query: {
      startTime: reservedStartTime.toISOString(),
      endTime: reservedEndTime.toISOString(),
    },
  });
});

// --- Then ---

Then('the reservation API responds with status {int}', (expected: number) => {
  assert.ok(lastResponse, 'No response recorded');
  assert.strictEqual(
    lastResponse.statusCode,
    expected,
    `Expected ${expected} but got ${lastResponse.statusCode}. Body: ${lastResponse.body}`
  );
});

Then('the response body contains a reservation with status active', () => {
  assert.ok(lastResponse, 'No response recorded');
  const body = JSON.parse(lastResponse.body) as { status: string; id: string; parkingSpaceId: string };
  assert.strictEqual(body.status, 'active', `Expected status=active but got ${body.status}`);
  assert.ok(body.id, 'Expected reservation id to be present');
  assert.ok(body.parkingSpaceId, 'Expected parkingSpaceId to be present');
});

Then('the response data does not include the reserved space', () => {
  assert.ok(lastResponse, 'No response recorded');
  assert.ok(currentSpaceId, 'No space ID to check against');
  const body = JSON.parse(lastResponse.body) as { data: Array<{ id: string }> };
  assert.ok(Array.isArray(body.data), 'Expected response.data to be an array');
  const spaceIds = body.data.map((s) => s.id);
  assert.ok(
    !spaceIds.includes(currentSpaceId),
    `Expected space ${currentSpaceId} to be excluded from available-spaces but it was present`
  );
});
