import { v4 as uuidv4 } from 'uuid';
import { ParkingSpace, SpaceStatus, SpaceType } from '../domain/parking-space';
import { query } from '../db/pool';

export interface ListParkingSpacesFilters {
  status?: SpaceStatus;
  spaceType?: SpaceType;
  parkingLotId?: string;
  active?: boolean;
}

export interface IParkingSpaceRepository {
  findById(id: string): Promise<ParkingSpace | null>;
  findByLotAndSpaceNumber(
    lotId: string,
    spaceNumber: string
  ): Promise<ParkingSpace | null>;
  findAll(filters?: ListParkingSpacesFilters): Promise<ParkingSpace[]>;
  save(
    data: Pick<
      ParkingSpace,
      'parkingLotId' | 'spaceNumber' | 'spaceType' | 'location' | 'status' | 'active'
    >
  ): Promise<ParkingSpace>;
  update(space: ParkingSpace): Promise<ParkingSpace>;
}

function rowToSpace(row: Record<string, unknown>): ParkingSpace {
  return {
    id: row.id as string,
    parkingLotId: row.parking_lot_id as string,
    spaceNumber: row.space_number as string,
    spaceType: row.space_type as SpaceType,
    location: (row.location as string | null) ?? null,
    status: row.status as SpaceStatus,
    active: row.active as boolean,
    createdAt: new Date(row.created_at as string),
    updatedAt: new Date(row.updated_at as string),
  };
}

class PgParkingSpaceRepository implements IParkingSpaceRepository {
  async findById(id: string): Promise<ParkingSpace | null> {
    const result = await query<Record<string, unknown>>(
      'SELECT * FROM parking_space WHERE id = $1 LIMIT 1',
      [id]
    );
    return result.rows[0] ? rowToSpace(result.rows[0]) : null;
  }

  async findByLotAndSpaceNumber(
    lotId: string,
    spaceNumber: string
  ): Promise<ParkingSpace | null> {
    const result = await query<Record<string, unknown>>(
      'SELECT * FROM parking_space WHERE parking_lot_id = $1 AND space_number = $2 LIMIT 1',
      [lotId, spaceNumber]
    );
    return result.rows[0] ? rowToSpace(result.rows[0]) : null;
  }

  async findAll(filters: ListParkingSpacesFilters = {}): Promise<ParkingSpace[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.status !== undefined) {
      params.push(filters.status);
      conditions.push(`status = $${params.length}`);
    }
    if (filters.spaceType !== undefined) {
      params.push(filters.spaceType);
      conditions.push(`space_type = $${params.length}`);
    }
    if (filters.parkingLotId !== undefined) {
      params.push(filters.parkingLotId);
      conditions.push(`parking_lot_id = $${params.length}`);
    }
    if (filters.active !== undefined) {
      params.push(filters.active);
      conditions.push(`active = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query<Record<string, unknown>>(
      `SELECT * FROM parking_space ${where} ORDER BY created_at ASC`,
      params
    );
    return result.rows.map(rowToSpace);
  }

  async save(
    data: Pick<
      ParkingSpace,
      'parkingLotId' | 'spaceNumber' | 'spaceType' | 'location' | 'status' | 'active'
    >
  ): Promise<ParkingSpace> {
    const result = await query<Record<string, unknown>>(
      `INSERT INTO parking_space (parking_lot_id, space_number, space_type, location, status, active)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [data.parkingLotId, data.spaceNumber, data.spaceType, data.location, data.status, data.active]
    );
    return rowToSpace(result.rows[0]);
  }

  async update(space: ParkingSpace): Promise<ParkingSpace> {
    const result = await query<Record<string, unknown>>(
      `UPDATE parking_space
       SET space_type = $1, location = $2, status = $3, active = $4, updated_at = now()
       WHERE id = $5
       RETURNING *`,
      [space.spaceType, space.location, space.status, space.active, space.id]
    );
    return rowToSpace(result.rows[0]);
  }
}

// In-memory store for MOCK_INFRA=1 — module-level so state persists across requests
export const mockSpaces = new Map<string, ParkingSpace>();

class InMemoryParkingSpaceRepository implements IParkingSpaceRepository {
  async findById(id: string): Promise<ParkingSpace | null> {
    return mockSpaces.get(id) ?? null;
  }

  async findByLotAndSpaceNumber(
    lotId: string,
    spaceNumber: string
  ): Promise<ParkingSpace | null> {
    return (
      [...mockSpaces.values()].find(
        (s) => s.parkingLotId === lotId && s.spaceNumber === spaceNumber
      ) ?? null
    );
  }

  async findAll(filters: ListParkingSpacesFilters = {}): Promise<ParkingSpace[]> {
    let spaces = [...mockSpaces.values()];
    if (filters.status !== undefined) spaces = spaces.filter((s) => s.status === filters.status);
    if (filters.spaceType !== undefined) spaces = spaces.filter((s) => s.spaceType === filters.spaceType);
    if (filters.parkingLotId !== undefined) spaces = spaces.filter((s) => s.parkingLotId === filters.parkingLotId);
    if (filters.active !== undefined) spaces = spaces.filter((s) => s.active === filters.active);
    return spaces.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async save(
    data: Pick<
      ParkingSpace,
      'parkingLotId' | 'spaceNumber' | 'spaceType' | 'location' | 'status' | 'active'
    >
  ): Promise<ParkingSpace> {
    const now = new Date();
    const space: ParkingSpace = {
      id: uuidv4(),
      parkingLotId: data.parkingLotId,
      spaceNumber: data.spaceNumber,
      spaceType: data.spaceType,
      location: data.location,
      status: data.status,
      active: data.active,
      createdAt: now,
      updatedAt: now,
    };
    mockSpaces.set(space.id, space);
    return space;
  }

  async update(space: ParkingSpace): Promise<ParkingSpace> {
    const updated = { ...space, updatedAt: new Date() };
    mockSpaces.set(space.id, updated);
    return updated;
  }
}

let _repo: IParkingSpaceRepository | null = null;

export function getParkingSpaceRepository(): IParkingSpaceRepository {
  if (!_repo) {
    _repo =
      process.env.MOCK_INFRA === '1'
        ? new InMemoryParkingSpaceRepository()
        : new PgParkingSpaceRepository();
  }
  return _repo;
}

export function resetParkingSpaceRepository(): void {
  mockSpaces.clear();
  _repo = null;
}
