import { query } from '../db/pool';
import { mockSpaces } from '../repositories/parking-space.repository';

export interface SpaceInfo {
  id: string;
  status: string;
  active: boolean;
}

export interface IParkingSpaceClient {
  findById(spaceId: string): Promise<SpaceInfo | null>;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`ParkingSpaceClient timeout after ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer!);
  }
}

async function withRetry<T>(fn: () => Promise<T>, attempts: number): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 100 * (i + 1)));
    }
  }
  throw lastErr;
}

class PgParkingSpaceClient implements IParkingSpaceClient {
  async findById(spaceId: string): Promise<SpaceInfo | null> {
    return withRetry(
      () =>
        withTimeout(
          query<SpaceInfo>(
            'SELECT id, status, active FROM parking_space WHERE id = $1 LIMIT 1',
            [spaceId]
          ).then((r) => r.rows[0] ?? null),
          5000
        ),
      2
    );
  }
}

class MockParkingSpaceClient implements IParkingSpaceClient {
  async findById(spaceId: string): Promise<SpaceInfo | null> {
    const space = mockSpaces.get(spaceId);
    if (!space) return null;
    return { id: space.id, status: space.status, active: space.active };
  }
}

let _client: IParkingSpaceClient | null = null;

export function getParkingSpaceClient(): IParkingSpaceClient {
  if (!_client) {
    _client =
      process.env.MOCK_INFRA === '1'
        ? new MockParkingSpaceClient()
        : new PgParkingSpaceClient();
  }
  return _client;
}

export function resetParkingSpaceClient(): void {
  _client = null;
}
