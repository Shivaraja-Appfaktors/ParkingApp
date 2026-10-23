import { v4 as uuidv4 } from 'uuid';
import { PoolClient } from 'pg';
import { VehicleEntry, EntryStatus, VehicleEntryOutboxEvent, VehicleCheckedInPayload, VehicleCheckedOutPayload } from '../domain/vehicle-entry';
import { ConflictError, NotFoundError } from '../errors';
import { withTransaction, query } from '../db/pool';
import { mockSpaces } from './parking-space.repository';

export interface KeysetCursor {
  checkedInAt: string;
  entryId: string;
}

export interface ListOptions {
  status?: EntryStatus;
  pageSize: number;
  cursor?: KeysetCursor;
}

export interface SearchOptions {
  licensePlate?: string;
  dateFrom?: string;
  dateTo?: string;
  pageSize: number;
  cursor?: KeysetCursor;
}

export interface PagedResult<T> {
  data: T[];
  nextCursor: string | null;
}

export function encodeCursor(entry: VehicleEntry): string {
  const cursor: KeysetCursor = { checkedInAt: entry.checkedInAt.toISOString(), entryId: entry.id };
  return Buffer.from(JSON.stringify(cursor)).toString('base64');
}

export interface IVehicleEntryRepository {
  findById(id: string): Promise<VehicleEntry | null>;
  checkIn(params: { licensePlate: string; spaceId: string }): Promise<VehicleEntry>;
  checkOut(entryId: string): Promise<VehicleEntry>;
  listEntries(opts: ListOptions): Promise<PagedResult<VehicleEntry>>;
  searchEntries(opts: SearchOptions): Promise<PagedResult<VehicleEntry>>;
}

function rowToEntry(row: Record<string, unknown>): VehicleEntry {
  return {
    id: row.id as string,
    licensePlate: row.license_plate as string,
    spaceId: (row.space_id as string | null) ?? null,
    status: row.status as 'open' | 'closed',
    checkedInAt: new Date(row.checked_in_at as string),
    checkedOutAt: row.checked_out_at ? new Date(row.checked_out_at as string) : null,
  };
}

class PgVehicleEntryRepository implements IVehicleEntryRepository {
  async findById(id: string): Promise<VehicleEntry | null> {
    return withTransaction(async (client: PoolClient) => {
      const result = await client.query<Record<string, unknown>>(
        'SELECT * FROM vehicle_entry WHERE id = $1 LIMIT 1',
        [id]
      );
      return result.rows[0] ? rowToEntry(result.rows[0]) : null;
    });
  }

  async listEntries({ status, pageSize, cursor }: ListOptions): Promise<PagedResult<VehicleEntry>> {
    const cursorTime = cursor?.checkedInAt ?? null;
    const cursorId = cursor?.entryId ?? null;
    const limit = pageSize + 1;

    const result = await query<Record<string, unknown>>(
      `SELECT id, license_plate, space_id, status, checked_in_at, checked_out_at
       FROM vehicle_entry
       WHERE ($1::text IS NULL OR status::text = $1)
         AND (
           $2::timestamptz IS NULL
           OR checked_in_at < $2::timestamptz
           OR (checked_in_at = $2::timestamptz AND id < $3::uuid)
         )
       ORDER BY checked_in_at DESC, id DESC
       LIMIT $4`,
      [status ?? null, cursorTime, cursorId, limit]
    );

    const rows = result.rows;
    const hasMore = rows.length > pageSize;
    const data = rows.slice(0, pageSize).map(rowToEntry);
    return { data, nextCursor: hasMore ? encodeCursor(data[data.length - 1]) : null };
  }

  async searchEntries({ licensePlate, dateFrom, dateTo, pageSize, cursor }: SearchOptions): Promise<PagedResult<VehicleEntry>> {
    const cursorTime = cursor?.checkedInAt ?? null;
    const cursorId = cursor?.entryId ?? null;
    const limit = pageSize + 1;

    const result = await query<Record<string, unknown>>(
      `SELECT id, license_plate, space_id, status, checked_in_at, checked_out_at
       FROM vehicle_entry
       WHERE ($1::text IS NULL OR license_plate = $1)
         AND ($2::timestamptz IS NULL OR checked_in_at >= $2::timestamptz)
         AND ($3::timestamptz IS NULL OR checked_in_at <= $3::timestamptz)
         AND (
           $4::timestamptz IS NULL
           OR checked_in_at < $4::timestamptz
           OR (checked_in_at = $4::timestamptz AND id < $5::uuid)
         )
       ORDER BY checked_in_at DESC, id DESC
       LIMIT $6`,
      [licensePlate ?? null, dateFrom ?? null, dateTo ?? null, cursorTime, cursorId, limit]
    );

    const rows = result.rows;
    const hasMore = rows.length > pageSize;
    const data = rows.slice(0, pageSize).map(rowToEntry);
    return { data, nextCursor: hasMore ? encodeCursor(data[data.length - 1]) : null };
  }

  async checkIn({ licensePlate, spaceId }: { licensePlate: string; spaceId: string }): Promise<VehicleEntry> {
    return withTransaction(async (client: PoolClient) => {
      const spaceResult = await client.query<{ status: string; active: boolean }>(
        'SELECT status, active FROM parking_space WHERE id = $1 FOR UPDATE',
        [spaceId]
      );
      if (!spaceResult.rows[0]) throw new NotFoundError('Parking space not found');
      const space = spaceResult.rows[0];
      if (!space.active) throw new ConflictError('Parking space is not active');
      if (space.status !== 'Free') throw new ConflictError('Parking space is not available');

      await client.query(
        "UPDATE parking_space SET status = 'Occupied', updated_at = now() WHERE id = $1",
        [spaceId]
      );

      let entryRow: Record<string, unknown>;
      try {
        const now = new Date();
        const entryResult = await client.query<Record<string, unknown>>(
          `INSERT INTO vehicle_entry (license_plate, space_id, status, checked_in_at)
           VALUES ($1, $2, 'open', $3) RETURNING *`,
          [licensePlate, spaceId, now]
        );
        entryRow = entryResult.rows[0];
      } catch (err: unknown) {
        const pgErr = err as { code?: string };
        if (pgErr.code === '23505') {
          throw new ConflictError('Vehicle already has an open entry or space is not available');
        }
        throw err;
      }

      const entry = rowToEntry(entryRow);

      const payload: VehicleCheckedInPayload = {
        entryId: entry.id,
        parkingSpaceId: spaceId,
        licensePlate,
        checkedInAt: entry.checkedInAt.toISOString(),
      };
      await client.query(
        `INSERT INTO vehicle_entry_outbox (aggregate_id, event_type, payload)
         VALUES ($1, $2, $3)`,
        [entry.id, 'VehicleCheckedIn', JSON.stringify(payload)]
      );

      return entry;
    });
  }

  async checkOut(entryId: string): Promise<VehicleEntry> {
    return withTransaction(async (client: PoolClient) => {
      const entryResult = await client.query<Record<string, unknown>>(
        'SELECT * FROM vehicle_entry WHERE id = $1 FOR UPDATE',
        [entryId]
      );
      if (!entryResult.rows[0]) throw new NotFoundError('Vehicle entry not found');
      const entry = rowToEntry(entryResult.rows[0]);
      if (entry.status === 'closed') throw new ConflictError('Entry is already closed');

      const now = new Date();
      const updatedResult = await client.query<Record<string, unknown>>(
        `UPDATE vehicle_entry SET status = 'closed', checked_out_at = $1 WHERE id = $2 RETURNING *`,
        [now, entryId]
      );
      const updated = rowToEntry(updatedResult.rows[0]);

      if (entry.spaceId) {
        await client.query(
          "UPDATE parking_space SET status = 'Free', updated_at = now() WHERE id = $1",
          [entry.spaceId]
        );
      }

      const payload: VehicleCheckedOutPayload = {
        entryId: updated.id,
        parkingSpaceId: updated.spaceId,
        licensePlate: updated.licensePlate,
        checkedOutAt: now.toISOString(),
      };
      await client.query(
        `INSERT INTO vehicle_entry_outbox (aggregate_id, event_type, payload)
         VALUES ($1, $2, $3)`,
        [updated.id, 'VehicleCheckedOut', JSON.stringify(payload)]
      );

      return updated;
    });
  }
}

// --- In-memory helpers ---

function sortEntriesDesc(entries: VehicleEntry[]): VehicleEntry[] {
  return [...entries].sort((a, b) => {
    const diff = b.checkedInAt.getTime() - a.checkedInAt.getTime();
    return diff !== 0 ? diff : b.id.localeCompare(a.id);
  });
}

function applyKeysetCursor(entries: VehicleEntry[], cursor: KeysetCursor): VehicleEntry[] {
  const cursorTime = new Date(cursor.checkedInAt).getTime();
  const start = entries.findIndex((e) => {
    const t = e.checkedInAt.getTime();
    return t < cursorTime || (t === cursorTime && e.id.localeCompare(cursor.entryId) < 0);
  });
  return start >= 0 ? entries.slice(start) : [];
}

// In-memory store for MOCK_INFRA=1
export const mockVehicleEntries = new Map<string, VehicleEntry>();
export const mockOutboxEvents = new Map<string, VehicleEntryOutboxEvent>();

class InMemoryVehicleEntryRepository implements IVehicleEntryRepository {
  async findById(id: string): Promise<VehicleEntry | null> {
    return mockVehicleEntries.get(id) ?? null;
  }

  async listEntries({ status, pageSize, cursor }: ListOptions): Promise<PagedResult<VehicleEntry>> {
    let entries = [...mockVehicleEntries.values()];
    if (status) entries = entries.filter((e) => e.status === status);
    entries = sortEntriesDesc(entries);
    if (cursor) entries = applyKeysetCursor(entries, cursor);
    const hasMore = entries.length > pageSize;
    const data = entries.slice(0, pageSize);
    return { data, nextCursor: hasMore ? encodeCursor(data[data.length - 1]) : null };
  }

  async searchEntries({ licensePlate, dateFrom, dateTo, pageSize, cursor }: SearchOptions): Promise<PagedResult<VehicleEntry>> {
    let entries = [...mockVehicleEntries.values()];
    if (licensePlate) entries = entries.filter((e) => e.licensePlate === licensePlate);
    if (dateFrom) {
      const from = new Date(dateFrom);
      entries = entries.filter((e) => e.checkedInAt >= from);
    }
    if (dateTo) {
      const to = new Date(dateTo);
      entries = entries.filter((e) => e.checkedInAt <= to);
    }
    entries = sortEntriesDesc(entries);
    if (cursor) entries = applyKeysetCursor(entries, cursor);
    const hasMore = entries.length > pageSize;
    const data = entries.slice(0, pageSize);
    return { data, nextCursor: hasMore ? encodeCursor(data[data.length - 1]) : null };
  }

  async checkIn({ licensePlate, spaceId }: { licensePlate: string; spaceId: string }): Promise<VehicleEntry> {
    const existing = [...mockVehicleEntries.values()].find(
      (e) => e.licensePlate === licensePlate && e.status === 'open'
    );
    if (existing) throw new ConflictError('Vehicle already has an open entry or space is not available');

    const space = mockSpaces.get(spaceId);
    if (!space) throw new NotFoundError('Parking space not found');
    if (!space.active) throw new ConflictError('Parking space is not active');
    if (space.status !== 'Free') throw new ConflictError('Parking space is not available');
    mockSpaces.set(spaceId, { ...space, status: 'Occupied', updatedAt: new Date() });

    const now = new Date();
    const entry: VehicleEntry = {
      id: uuidv4(),
      licensePlate,
      spaceId,
      status: 'open',
      checkedInAt: now,
      checkedOutAt: null,
    };
    mockVehicleEntries.set(entry.id, entry);

    const outboxEvent: VehicleEntryOutboxEvent = {
      id: uuidv4(),
      aggregateId: entry.id,
      eventType: 'VehicleCheckedIn',
      payload: { entryId: entry.id, parkingSpaceId: spaceId, licensePlate, checkedInAt: now.toISOString() },
      createdAt: now,
      publishedAt: null,
    };
    mockOutboxEvents.set(outboxEvent.id, outboxEvent);

    return entry;
  }

  async checkOut(entryId: string): Promise<VehicleEntry> {
    const entry = mockVehicleEntries.get(entryId);
    if (!entry) throw new NotFoundError('Vehicle entry not found');
    if (entry.status === 'closed') throw new ConflictError('Entry is already closed');

    const now = new Date();
    const updated: VehicleEntry = { ...entry, status: 'closed', checkedOutAt: now };
    mockVehicleEntries.set(entryId, updated);

    if (entry.spaceId) {
      const space = mockSpaces.get(entry.spaceId);
      if (space) mockSpaces.set(entry.spaceId, { ...space, status: 'Free', updatedAt: new Date() });
    }

    const outboxEvent: VehicleEntryOutboxEvent = {
      id: uuidv4(),
      aggregateId: updated.id,
      eventType: 'VehicleCheckedOut',
      payload: {
        entryId: updated.id,
        parkingSpaceId: updated.spaceId,
        licensePlate: updated.licensePlate,
        checkedOutAt: now.toISOString(),
      },
      createdAt: now,
      publishedAt: null,
    };
    mockOutboxEvents.set(outboxEvent.id, outboxEvent);

    return updated;
  }
}

let _repo: IVehicleEntryRepository | null = null;

export function getVehicleEntryRepository(): IVehicleEntryRepository {
  if (!_repo) {
    _repo =
      process.env.MOCK_INFRA === '1'
        ? new InMemoryVehicleEntryRepository()
        : new PgVehicleEntryRepository();
  }
  return _repo;
}

export function resetVehicleEntryRepository(): void {
  mockVehicleEntries.clear();
  mockOutboxEvents.clear();
  _repo = null;
}
