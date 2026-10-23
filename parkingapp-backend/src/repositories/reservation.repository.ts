import { v4 as uuidv4 } from 'uuid';
import { Reservation, ReservationStatus, RESERVATION_STATUS, AvailableSpaceInfo } from '../domain/reservation';
import { ConflictError, NotFoundError } from '../errors';
import { query, withTransaction } from '../db/pool';
import { mockSpaces } from './parking-space.repository';

export interface CreateReservationData {
  parkingSpaceId: string;
  licensePlate: string;
  startTime: Date;
  endTime: Date;
}

export interface UpdateReservationData {
  startTime: Date;
  endTime: Date;
}

export interface ListReservationsFilters {
  status?: ReservationStatus;
  from?: Date;
  to?: Date;
  parkingSpaceId?: string;
  page?: number;
  limit?: number;
}

export interface HonorResult {
  reservation: Reservation;
  outboxId: string;
}

export interface IReservationRepository {
  findAvailableSpaces(startTime: Date, endTime: Date): Promise<AvailableSpaceInfo[]>;
  create(data: CreateReservationData): Promise<Reservation>;
  findById(id: string): Promise<Reservation | null>;
  findAll(filters: ListReservationsFilters): Promise<{ data: Reservation[]; total: number }>;
  update(id: string, data: UpdateReservationData): Promise<Reservation>;
  cancel(id: string): Promise<Reservation>;
  honor(id: string): Promise<HonorResult>;
}

export interface OutboxEntry {
  id: string;
  reservationId: string;
  eventType: string;
  payload: {
    reservationId: string;
    parkingSpaceId: string;
    licensePlate: string;
    honoredAt: string;
  };
  eventKey: string;
  createdAt: Date;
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

  async findAll(filters: ListReservationsFilters): Promise<{ data: Reservation[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIdx = 1;

    if (filters.status) {
      conditions.push(`status = $${paramIdx++}`);
      params.push(filters.status);
    }
    if (filters.from) {
      conditions.push(`start_time >= $${paramIdx++}`);
      params.push(filters.from);
    }
    if (filters.to) {
      conditions.push(`start_time <= $${paramIdx++}`);
      params.push(filters.to);
    }
    if (filters.parkingSpaceId) {
      conditions.push(`parking_space_id = $${paramIdx++}`);
      params.push(filters.parkingSpaceId);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await query<{ count: string }>(
      `SELECT COUNT(*) as count FROM reservation ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].count, 10);

    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const offset = (page - 1) * limit;

    const dataResult = await query<Record<string, unknown>>(
      `SELECT * FROM reservation ${whereClause} ORDER BY created_at DESC LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
      [...params, limit, offset]
    );

    return { data: dataResult.rows.map(rowToReservation), total };
  }

  async update(id: string, data: UpdateReservationData): Promise<Reservation> {
    try {
      const result = await query<Record<string, unknown>>(
        `UPDATE reservation
         SET start_time = $2, end_time = $3, updated_at = now()
         WHERE id = $1 AND status = 'active'
         RETURNING *`,
        [id, data.startTime, data.endTime]
      );
      if (result.rows.length === 0) {
        const existing = await query<{ id: string }>(
          'SELECT id FROM reservation WHERE id = $1',
          [id]
        );
        if (existing.rows.length === 0) throw new NotFoundError('Reservation not found');
        throw new ConflictError('Reservation not active');
      }
      return rowToReservation(result.rows[0]);
    } catch (err: unknown) {
      const pgErr = err as { code?: string };
      if (pgErr.code === '23P01') {
        throw new ConflictError('Overlapping time window or reservation not active');
      }
      throw err;
    }
  }

  async cancel(id: string): Promise<Reservation> {
    const result = await query<Record<string, unknown>>(
      `UPDATE reservation
       SET status = 'cancelled', updated_at = now()
       WHERE id = $1 AND status = 'active'
       RETURNING *`,
      [id]
    );
    if (result.rows.length === 0) {
      const existing = await query<{ id: string }>(
        'SELECT id FROM reservation WHERE id = $1',
        [id]
      );
      if (existing.rows.length === 0) throw new NotFoundError('Reservation not found');
      throw new ConflictError('Reservation not active');
    }
    return rowToReservation(result.rows[0]);
  }

  async honor(id: string): Promise<HonorResult> {
    return withTransaction(async (client) => {
      const updateResult = await client.query<Record<string, unknown>>(
        `UPDATE reservation
         SET status = 'completed', updated_at = now()
         WHERE id = $1 AND status = 'active'
         RETURNING *`,
        [id]
      );
      if (updateResult.rows.length === 0) {
        const existing = await client.query<{ id: string }>(
          'SELECT id FROM reservation WHERE id = $1',
          [id]
        );
        if (existing.rows.length === 0) throw new NotFoundError('Reservation not found');
        throw new ConflictError('Reservation not active');
      }

      const reservation = rowToReservation(updateResult.rows[0]);
      const eventKey = `ReservationHonored:${id}`;
      const payload = {
        reservationId: reservation.id,
        parkingSpaceId: reservation.parkingSpaceId,
        licensePlate: reservation.licensePlate,
        honoredAt: reservation.updatedAt.toISOString(),
      };

      const outboxResult = await client.query<{ id: string }>(
        `INSERT INTO reservation_honored_outbox (reservation_id, event_type, payload, event_key)
         VALUES ($1, 'ReservationHonored', $2, $3)
         ON CONFLICT (event_key) DO UPDATE SET reservation_id = EXCLUDED.reservation_id
         RETURNING id`,
        [id, JSON.stringify(payload), eventKey]
      );

      return { reservation, outboxId: outboxResult.rows[0].id };
    });
  }
}

// In-memory store for MOCK_INFRA=1
export const mockReservations = new Map<string, Reservation>();
export const mockOutboxEntries = new Map<string, OutboxEntry>();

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

  async findAll(filters: ListReservationsFilters): Promise<{ data: Reservation[]; total: number }> {
    let all = [...mockReservations.values()];
    if (filters.status) all = all.filter((r) => r.status === filters.status);
    if (filters.from) all = all.filter((r) => r.startTime >= filters.from!);
    if (filters.to) all = all.filter((r) => r.startTime <= filters.to!);
    if (filters.parkingSpaceId) all = all.filter((r) => r.parkingSpaceId === filters.parkingSpaceId);

    const total = all.length;
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const offset = (page - 1) * limit;
    const data = all
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(offset, offset + limit);

    return { data, total };
  }

  async update(id: string, data: UpdateReservationData): Promise<Reservation> {
    const existing = mockReservations.get(id);
    if (!existing) throw new NotFoundError('Reservation not found');
    if (existing.status !== 'active') throw new ConflictError('Reservation not active');

    const hasOverlap = [...mockReservations.values()].some(
      (r) =>
        r.id !== id &&
        r.parkingSpaceId === existing.parkingSpaceId &&
        r.status === 'active' &&
        r.startTime < data.endTime &&
        r.endTime > data.startTime
    );
    if (hasOverlap) {
      throw new ConflictError('Overlapping time window or reservation not active');
    }

    const updated: Reservation = {
      ...existing,
      startTime: data.startTime,
      endTime: data.endTime,
      updatedAt: new Date(),
    };
    mockReservations.set(id, updated);
    return updated;
  }

  async cancel(id: string): Promise<Reservation> {
    const existing = mockReservations.get(id);
    if (!existing) throw new NotFoundError('Reservation not found');
    if (existing.status !== 'active') throw new ConflictError('Reservation not active');

    const updated: Reservation = { ...existing, status: 'cancelled', updatedAt: new Date() };
    mockReservations.set(id, updated);
    return updated;
  }

  async honor(id: string): Promise<HonorResult> {
    const existing = mockReservations.get(id);
    if (!existing) throw new NotFoundError('Reservation not found');
    if (existing.status !== 'active') throw new ConflictError('Reservation not active');

    const now = new Date();
    const updated: Reservation = { ...existing, status: 'completed', updatedAt: now };
    mockReservations.set(id, updated);

    const eventKey = `ReservationHonored:${id}`;
    if (!mockOutboxEntries.has(eventKey)) {
      mockOutboxEntries.set(eventKey, {
        id: uuidv4(),
        reservationId: id,
        eventType: 'ReservationHonored',
        payload: {
          reservationId: updated.id,
          parkingSpaceId: updated.parkingSpaceId,
          licensePlate: updated.licensePlate,
          honoredAt: updated.updatedAt.toISOString(),
        },
        eventKey,
        createdAt: now,
      });
    }

    return { reservation: updated, outboxId: mockOutboxEntries.get(eventKey)!.id };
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
  mockOutboxEntries.clear();
  _repo = null;
}

// Export RESERVATION_STATUS for Zod schema reuse
export { RESERVATION_STATUS };
