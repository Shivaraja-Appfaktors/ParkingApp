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
let currentReservationId: string | null = null;
let currentSpaceId: string | null = null;

Before(async () => {
  lastResponse = null;
  currentReservationId = null;
  currentSpaceId = null;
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
    body: { name: `MgmtLot-${uuidv4().slice(0, 8)}` },
  });
  assert.strictEqual(lotRes.statusCode, 201, `Setup lot failed: ${lotRes.body}`);
  const lotId = (JSON.parse(lotRes.body) as { id: string }).id;

  const spaceRes = await apiRequest({
    path: '/api/parking-spaces',
    method: 'POST',
    body: { parkingLotId: lotId, spaceNumber: `M${uuidv4().slice(0, 4)}`, spaceType: 'Standard' },
  });
  assert.strictEqual(spaceRes.statusCode, 201, `Setup space failed: ${spaceRes.body}`);
  return (JSON.parse(spaceRes.body) as { id: string }).id;
}

async function bookReservation(spaceId: string, offsetHours = 24, durationHours = 2): Promise<string> {
  const start = new Date(Date.now() + offsetHours * 3600 * 1000);
  const end = new Date(start.getTime() + durationHours * 3600 * 1000);
  const res = await apiRequest({
    path: '/api/reservations',
    method: 'POST',
    body: {
      parkingSpaceId: spaceId,
      licensePlate: `MG${uuidv4().slice(0, 4).toUpperCase()}`,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
    },
  });
  assert.strictEqual(res.statusCode, 201, `Setup reservation failed: ${res.body}`);
  return (JSON.parse(res.body) as { id: string }).id;
}

// --- Given ---

Given('an active reservation is prepared for management tests', async () => {
  currentSpaceId = await createParkingLotAndSpace();
  currentReservationId = await bookReservation(currentSpaceId, 24, 2);
});

Given('a cancelled reservation is prepared for management tests', async () => {
  currentSpaceId = await createParkingLotAndSpace();
  currentReservationId = await bookReservation(currentSpaceId, 24, 2);
  const cancelRes = await apiRequest({
    path: `/api/reservations/${currentReservationId}/cancel`,
    method: 'POST',
  });
  assert.strictEqual(cancelRes.statusCode, 200, `Setup cancel failed: ${cancelRes.body}`);
});

Given('two active reservations exist on the same space for management tests', async () => {
  currentSpaceId = await createParkingLotAndSpace();
  // First reservation: 24-26h from now (this is the one we'll try to modify)
  currentReservationId = await bookReservation(currentSpaceId, 24, 2);
  // Second reservation on the same space: 28-32h (this is the overlap target)
  await bookReservation(currentSpaceId, 28, 4);
});

// --- When ---

When('the honor endpoint is called for the reservation', async () => {
  assert.ok(currentReservationId, 'No reservation id from Given step');
  lastResponse = await apiRequest({
    path: `/api/reservations/${currentReservationId}/honor`,
    method: 'POST',
  });
});

When('the cancel endpoint is called for the reservation', async () => {
  assert.ok(currentReservationId, 'No reservation id from Given step');
  lastResponse = await apiRequest({
    path: `/api/reservations/${currentReservationId}/cancel`,
    method: 'POST',
  });
});

When('the modify endpoint moves the first reservation to an overlapping window', async () => {
  assert.ok(currentReservationId, 'No reservation id from Given step');
  // Move the first reservation to 29-31h (overlapping with the 28-32h reservation on the same space)
  const overlapStart = new Date(Date.now() + 29 * 3600 * 1000);
  const overlapEnd = new Date(Date.now() + 31 * 3600 * 1000);
  lastResponse = await apiRequest({
    path: `/api/reservations/${currentReservationId}`,
    method: 'PUT',
    body: {
      startTime: overlapStart.toISOString(),
      endTime: overlapEnd.toISOString(),
    },
  });
});

When('the get-by-id endpoint is called for the reservation', async () => {
  assert.ok(currentReservationId, 'No reservation id from Given step');
  lastResponse = await apiRequest({
    path: `/api/reservations/${currentReservationId}`,
  });
});

When('the list reservations endpoint is called', async () => {
  lastResponse = await apiRequest({ path: '/api/reservations' });
});

// --- Then ---

Then('the management API responds with status {int}', (expected: number) => {
  assert.ok(lastResponse, 'No response recorded');
  assert.strictEqual(
    lastResponse.statusCode,
    expected,
    `Expected ${expected} but got ${lastResponse.statusCode}. Body: ${lastResponse.body}`
  );
});

Then('the outbox contains a ReservationHonored event for the reservation', async () => {
  assert.ok(currentReservationId, 'No reservation id to check against');
  const outboxRes = await apiRequest({ path: '/api/reservations/test-mock-outbox' });
  assert.strictEqual(outboxRes.statusCode, 200, `Outbox hook failed: ${outboxRes.body}`);
  const entries = JSON.parse(outboxRes.body) as Array<{
    reservationId: string;
    eventType: string;
    payload: { reservationId: string; parkingSpaceId: string; licensePlate: string; honoredAt: string };
  }>;
  const entry = entries.find((e) => e.reservationId === currentReservationId);
  assert.ok(
    entry,
    `Expected ReservationHonored outbox entry for ${currentReservationId} but none found. Entries: ${JSON.stringify(entries)}`
  );
  assert.strictEqual(entry.eventType, 'ReservationHonored');
  assert.ok(entry.payload.reservationId, 'Expected payload.reservationId');
  assert.ok(entry.payload.parkingSpaceId, 'Expected payload.parkingSpaceId');
  assert.ok(entry.payload.licensePlate, 'Expected payload.licensePlate');
  assert.ok(entry.payload.honoredAt, 'Expected payload.honoredAt');
});

Then('the response body contains the reservation id', () => {
  assert.ok(lastResponse, 'No response recorded');
  assert.ok(currentReservationId, 'No reservation id to check against');
  const body = JSON.parse(lastResponse.body) as { id: string };
  assert.ok(body.id, 'Expected reservation id in response body');
  assert.strictEqual(body.id, currentReservationId, `Expected id ${currentReservationId} but got ${body.id}`);
});

Then('the response data is an array', () => {
  assert.ok(lastResponse, 'No response recorded');
  const body = JSON.parse(lastResponse.body) as { data: unknown[] };
  assert.ok(Array.isArray(body.data), `Expected response.data to be an array but got: ${JSON.stringify(body)}`);
});
