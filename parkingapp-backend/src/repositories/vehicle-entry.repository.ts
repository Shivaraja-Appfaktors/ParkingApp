import { v4 as uuidv4 } from 'uuid';
import { PoolClient } from 'pg';
import { VehicleEntry, VehicleEntryOutboxEvent, VehicleCheckedInPayload, VehicleCheckedOutPayload } from '../domain/vehicle-entry';
import { ConflictError, NotFoundError } from '../errors';
import { withTransaction } from '../db/pool';
import { mockSpaces } from './parking-space.repository';

export interface IVehicleEntryRepository {
  findById(id: string): Promise<VehicleEntry | null>;
  checkIn(params: { licensePlate: string; spaceId: string }): Promise<VehicleEntry>;
  checkOut(entryId: string): Promise<VehicleEntry>;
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

  async checkIn({ licensePlate, spaceId }: { licensePlate: string; spaceId: string }): Promise<VehicleEntry> {
    return withTransaction(async (client: PoolClient) => {
      // Lock and validate parking space
      const spaceResult = await client.query<{ status: string; active: boolean }>(
        'SELECT status, active FROM parking_space WHERE id = $1 FOR UPDATE',
        [spaceId]
      );
      if (!spaceResult.rows[0]) throw new NotFoundError('Parking space not found');
      const space = spaceResult.rows[0];
      if (!space.active) throw new ConflictError('Parking space is not active');
      if (space.status !== 'Free') throw new ConflictError('Parking space is not available');

      // Update space to Occupied
      await client.query(
        "UPDATE parking_space SET status = 'Occupied', updated_at = now() WHERE id = $1",
        [spaceId]
      );

      // Insert vehicle entry (unique index on open+plate prevents duplicates)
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

      // Insert outbox event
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
      // Lock the entry
      const entryResult = await client.query<Record<string, unknown>>(
        'SELECT * FROM vehicle_entry WHERE id = $1 FOR UPDATE',
        [entryId]
      );
      if (!entryResult.rows[0]) throw new NotFoundError('Vehicle entry not found');
      const entry = rowToEntry(entryResult.rows[0]);
      if (entry.status === 'closed') throw new ConflictError('Entry is already closed');

      // Close the entry
      const now = new Date();
      const updatedResult = await client.query<Record<string, unknown>>(
        `UPDATE vehicle_entry SET status = 'closed', checked_out_at = $1 WHERE id = $2 RETURNING *`,
        [now, entryId]
      );
      const updated = rowToEntry(updatedResult.rows[0]);

      // Release parking space
      if (entry.spaceId) {
        await client.query(
          "UPDATE parking_space SET status = 'Free', updated_at = now() WHERE id = $1",
          [entry.spaceId]
        );
      }

      // Insert outbox event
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

// In-memory store for MOCK_INFRA=1
export const mockVehicleEntries = new Map<string, VehicleEntry>();
export const mockOutboxEvents = new Map<string, VehicleEntryOutboxEvent>();

class InMemoryVehicleEntryRepository implements IVehicleEntryRepository {
  async findById(id: string): Promise<VehicleEntry | null> {
    return mockVehicleEntries.get(id) ?? null;
  }

  async checkIn({ licensePlate, spaceId }: { licensePlate: string; spaceId: string }): Promise<VehicleEntry> {
    // Check for existing open entry for this plate
    const existing = [...mockVehicleEntries.values()].find(
      (e) => e.licensePlate === licensePlate && e.status === 'open'
    );
    if (existing) throw new ConflictError('Vehicle already has an open entry or space is not available');

    // Validate and claim space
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

    // Release space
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
