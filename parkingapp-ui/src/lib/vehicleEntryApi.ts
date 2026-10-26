import { apiClient } from './apiClient';

export type EntryStatus = 'open' | 'closed';

export interface VehicleEntry {
  id: string;
  licensePlate: string;
  spaceId: string | null;
  status: EntryStatus;
  checkedInAt: string;
  checkedOutAt: string | null;
}

export interface CheckInRequest {
  licensePlate: string;
  parkingSpaceId: string;
}

export interface VehicleEntryListParams {
  status?: EntryStatus;
  cursor?: string;
  limit?: number;
}

export interface VehicleEntrySearchParams {
  licensePlate?: string;
  status?: EntryStatus;
  dateFrom?: string;
  dateTo?: string;
  cursor?: string;
  limit?: number;
}

export interface VehicleEntryPage {
  entries: VehicleEntry[];
  nextCursor: string | null;
}

const LICENSE_PLATE_REGEX = /^[A-Z0-9][A-Z0-9 \-]{0,18}[A-Z0-9]$|^[A-Z0-9]$/;

export interface CheckInValidationErrors {
  licensePlate?: string;
  parkingSpaceId?: string;
}

export interface SearchValidationErrors {
  licensePlate?: string;
  dateRange?: string;
}

export function validateCheckIn(licensePlate: string, parkingSpaceId: string): CheckInValidationErrors {
  const errors: CheckInValidationErrors = {};
  const plate = licensePlate.trim().toUpperCase();
  if (!plate) {
    errors.licensePlate = 'License plate is required.';
  } else if (!LICENSE_PLATE_REGEX.test(plate)) {
    errors.licensePlate = 'License plate format is invalid (letters, digits, spaces and hyphens, 1–20 characters).';
  }
  if (!parkingSpaceId.trim()) {
    errors.parkingSpaceId = 'Parking space ID is required.';
  }
  return errors;
}

export function validateEntrySearch(params: {
  licensePlate?: string;
  dateFrom?: string;
  dateTo?: string;
}): SearchValidationErrors {
  const errors: SearchValidationErrors = {};
  if (params.licensePlate) {
    const plate = params.licensePlate.trim().toUpperCase();
    if (!LICENSE_PLATE_REGEX.test(plate)) {
      errors.licensePlate = 'Invalid license plate format (letters, digits, spaces and hyphens, 1–20 characters).';
    }
  }
  if (params.dateFrom && params.dateTo) {
    if (new Date(params.dateTo) < new Date(params.dateFrom)) {
      errors.dateRange = 'End date must be on or after start date.';
    }
  }
  return errors;
}

export function parseVehicleEntryApiError(err: unknown): { status: number; message: string } {
  if (err instanceof Error) {
    const match = err.message.match(/^API (\d+): ([\s\S]*)$/);
    if (match) {
      return { status: parseInt(match[1], 10), message: match[2].trim() };
    }
    return { status: 0, message: err.message };
  }
  return { status: 0, message: 'Unknown error' };
}

function buildQuery(params: Record<string, string | undefined>): string {
  const qs = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v!)}`)
    .join('&');
  return qs ? `?${qs}` : '';
}

export const vehicleEntryApi = {
  checkIn: (data: CheckInRequest) =>
    apiClient.post<VehicleEntry>('/vehicle-entries', data),
  checkOut: (id: string) =>
    apiClient.post<VehicleEntry>(`/vehicle-entries/${id}/check-out`, {}),
  get: (id: string) =>
    apiClient.get<VehicleEntry>(`/vehicle-entries/${id}`),
  list: (params: VehicleEntryListParams = {}) => {
    const qs = buildQuery({
      status: params.status,
      cursor: params.cursor,
      limit: params.limit !== undefined ? String(params.limit) : undefined,
    });
    return apiClient.get<VehicleEntryPage>(`/vehicle-entries${qs}`);
  },
  search: (params: VehicleEntrySearchParams) => {
    const qs = buildQuery({
      licensePlate: params.licensePlate,
      status: params.status,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      cursor: params.cursor,
      limit: params.limit !== undefined ? String(params.limit) : undefined,
    });
    return apiClient.get<VehicleEntryPage>(`/vehicle-entries/search${qs}`);
  },
};
