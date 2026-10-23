import { v4 as uuidv4 } from 'uuid';
import { Reservation, ReservationStatus, AvailableSpaceInfo } from '../domain/reservation';
import { ConflictError } from '../errors';
import { query } from '../db/pool';
import { mockSpaces } from './parking-space.repository';

export interface CreateReservationData {
  parkingSpaceId: string;
  licensePlate: string;
  startTime: Date;
  endTime: Date;
}

export interface IReservationRepository {
  findAvailableSpaces(startTime: Date, endTime: Date): Promise<AvailableSpaceInfo[]>;
  create(data: CreateReservationData): Promise<Reservation>;
  findById(id: string): Promise<Reservation | null>;
}

function rowToReservation(row: Record<string, unknown>): Reservation {
  return {
    id: row.id as string,
    parkingSpaceId: row.parking_space_id as string,
    licensePlate: row.license_plate as string,
    status: row.status as ReservationStatus,
    startTime: new Date(row.start_time as string),
    endTime: new Date(row.end_time as string),
    createdAt: new Date(row.created_at as string),
    updatedAt: new Date(row.updated_at as string),
  };
}

class PgReservationRepository implements IReservationRepository {
  async findAvailableSpaces(startTime: Date, endTime: Date): Promise<AvailableSpaceInfo[]> {
    const result = await query<Record<string, unknown>>(
      `SELECT ps.id, ps.space_number, ps.space_type, ps.location, ps.status
       FROM parking_space ps
       WHERE ps.active = true
         AND NOT EXISTS (
           SELECT 1 FROM reservation r
           WHERE r.parking_space_id = ps.id
             AND r.status = 'active'
             AND r.start_time < $2
             AND r.end_time > $1
         )
       ORDER BY ps.space_number`,
      [startTime, endTime]
    );
    return result.rows.map((row) => ({
      id: row.id as string,
      spaceNumber: row.space_number as string,
      spaceType: row.space_type as string,
      location: (row.location as string | null) ?? null,
      status: row.status as string,
    }));
  }

  async create(data: CreateReservationData): Promise<Reservation> {
    try {
      const result = await query<Record<string, unknown>>(
        `INSERT INTO reservation (parking_space_id, vehicle_id, license_plate, status, start_time, end_time)
         VALUES ($1, gen_random_uuid(), $2, 'active', $3, $4)
         RETURNING *`,
        [data.parkingSpaceId, data.licensePlate, data.startTime, data.endTime]
      );
      return rowToReservation(result.rows[0]);
    } catch (err: unknown) {
      const pgErr = err as { code?: string };
      if (pgErr.code === '23P01') {
        throw new ConflictError('Space already reserved for an overlapping time window');
      }
      throw err;
    }
  }

  async findById(id: string): Promise<Reservation | null> {
    const result = await query<Record<string, unknown>>(
      'SELECT * FROM reservation WHERE id = $1 LIMIT 1',
      [id]
    );
    return result.rows[0] ? rowToReservation(result.rows[0]) : null;
  }
}

// In-memory store for MOCK_INFRA=1
export const mockReservations = new Map<string, Reservation>();

class InMemoryReservationRepository implements IReservationRepository {
  async findAvailableSpaces(startTime: Date, endTime: Date): Promise<AvailableSpaceInfo[]> {
    const result: AvailableSpaceInfo[] = [];
    for (const space of mockSpaces.values()) {
      if (!space.active) continue;
      const hasOverlap = [...mockReservations.values()].some(
        (r) =>
          r.parkingSpaceId === space.id &&
          r.status === 'active' &&
          r.startTime < endTime &&
          r.endTime > startTime
      );
      if (!hasOverlap) {
        result.push({
          id: space.id,
          spaceNumber: space.spaceNumber,
          spaceType: space.spaceType,
          location: space.location,
          status: space.status,
        });
      }
    }
    return result;
  }

  async create(data: CreateReservationData): Promise<Reservation> {
    const hasOverlap = [...mockReservations.values()].some(
      (r) =>
        r.parkingSpaceId === data.parkingSpaceId &&
        r.status === 'active' &&
        r.startTime < data.endTime &&
        r.endTime > data.startTime
    );
    if (hasOverlap) {
      throw new ConflictError('Space already reserved for an overlapping time window');
    }
    const now = new Date();
    const reservation: Reservation = {
      id: uuidv4(),
      parkingSpaceId: data.parkingSpaceId,
      licensePlate: data.licensePlate,
      status: 'active',
      startTime: data.startTime,
      endTime: data.endTime,
      createdAt: now,
      updatedAt: now,
    };
    mockReservations.set(reservation.id, reservation);
    return reservation;
  }

  async findById(id: string): Promise<Reservation | null> {
    return mockReservations.get(id) ?? null;
  }
}

let _repo: IReservationRepository | null = null;

export function getReservationRepository(): IReservationRepository {
  if (!_repo) {
    _repo =
      process.env.MOCK_INFRA === '1'
        ? new InMemoryReservationRepository()
        : new PgReservationRepository();
  }
  return _repo;
}

export function resetReservationRepository(): void {
  mockReservations.clear();
  _repo = null;
}
