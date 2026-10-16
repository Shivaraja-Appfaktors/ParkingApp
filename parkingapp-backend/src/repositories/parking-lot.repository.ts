import { v4 as uuidv4 } from 'uuid';
import { ParkingLot } from '../domain/parking-lot';
import { query } from '../db/pool';

export interface IParkingLotRepository {
  findByName(name: string): Promise<ParkingLot | null>;
  findById(id: string): Promise<ParkingLot | null>;
  save(data: Pick<ParkingLot, 'name' | 'location'>): Promise<ParkingLot>;
  findAll(): Promise<ParkingLot[]>;
}

function rowToLot(row: Record<string, unknown>): ParkingLot {
  return {
    id: row.id as string,
    name: row.name as string,
    location: (row.location as string | null) ?? null,
    createdAt: new Date(row.created_at as string),
    updatedAt: new Date(row.updated_at as string),
  };
}

class PgParkingLotRepository implements IParkingLotRepository {
  async findByName(name: string): Promise<ParkingLot | null> {
    const result = await query<Record<string, unknown>>(
      'SELECT * FROM parking_lot WHERE name = $1 LIMIT 1',
      [name]
    );
    return result.rows[0] ? rowToLot(result.rows[0]) : null;
  }

  async findById(id: string): Promise<ParkingLot | null> {
    const result = await query<Record<string, unknown>>(
      'SELECT * FROM parking_lot WHERE id = $1 LIMIT 1',
      [id]
    );
    return result.rows[0] ? rowToLot(result.rows[0]) : null;
  }

  async save(data: Pick<ParkingLot, 'name' | 'location'>): Promise<ParkingLot> {
    const result = await query<Record<string, unknown>>(
      `INSERT INTO parking_lot (name, location)
       VALUES ($1, $2)
       RETURNING *`,
      [data.name, data.location]
    );
    return rowToLot(result.rows[0]);
  }

  async findAll(): Promise<ParkingLot[]> {
    const result = await query<Record<string, unknown>>(
      'SELECT * FROM parking_lot ORDER BY created_at ASC'
    );
    return result.rows.map(rowToLot);
  }
}

// In-memory store for MOCK_INFRA=1 — module-level so state persists across requests
export const mockLots = new Map<string, ParkingLot>();

class InMemoryParkingLotRepository implements IParkingLotRepository {
  async findByName(name: string): Promise<ParkingLot | null> {
    return [...mockLots.values()].find((l) => l.name === name) ?? null;
  }

  async findById(id: string): Promise<ParkingLot | null> {
    return mockLots.get(id) ?? null;
  }

  async save(data: Pick<ParkingLot, 'name' | 'location'>): Promise<ParkingLot> {
    const now = new Date();
    const lot: ParkingLot = {
      id: uuidv4(),
      name: data.name,
      location: data.location,
      createdAt: now,
      updatedAt: now,
    };
    mockLots.set(lot.id, lot);
    return lot;
  }

  async findAll(): Promise<ParkingLot[]> {
    return [...mockLots.values()].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
    );
  }
}

let _repo: IParkingLotRepository | null = null;

export function getParkingLotRepository(): IParkingLotRepository {
  if (!_repo) {
    _repo =
      process.env.MOCK_INFRA === '1'
        ? new InMemoryParkingLotRepository()
        : new PgParkingLotRepository();
  }
  return _repo;
}

export function resetParkingLotRepository(): void {
  mockLots.clear();
  _repo = null;
}
