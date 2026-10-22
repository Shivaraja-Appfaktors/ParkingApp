export const ENTRY_STATUS = ['open', 'closed'] as const;
export type EntryStatus = (typeof ENTRY_STATUS)[number];

export interface VehicleEntry {
  id: string;
  licensePlate: string;
  spaceId: string | null;
  status: EntryStatus;
  checkedInAt: Date;
  checkedOutAt: Date | null;
}

export interface VehicleCheckedInPayload {
  entryId: string;
  parkingSpaceId: string;
  licensePlate: string;
  checkedInAt: string;
}

export interface VehicleCheckedOutPayload {
  entryId: string;
  parkingSpaceId: string | null;
  licensePlate: string;
  checkedOutAt: string;
}

export type OutboxEventType = 'VehicleCheckedIn' | 'VehicleCheckedOut';

export interface VehicleEntryOutboxEvent {
  id: string;
  aggregateId: string;
  eventType: OutboxEventType;
  payload: VehicleCheckedInPayload | VehicleCheckedOutPayload;
  createdAt: Date;
  publishedAt: Date | null;
}
