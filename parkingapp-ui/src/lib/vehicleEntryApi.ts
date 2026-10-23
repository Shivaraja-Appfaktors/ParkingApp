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

const LICENSE_PLATE_REGEX = /^[A-Z0-9][A-Z0-9 \-]{0,18}[A-Z0-9]$|^[A-Z0-9]$/;

export interface CheckInValidationErrors {
  licensePlate?: string;
  parkingSpaceId?: string;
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

export const vehicleEntryApi = {
  checkIn: (data: CheckInRequest) =>
    apiClient.post<VehicleEntry>('/vehicle-entries', data),
  checkOut: (id: string) =>
    apiClient.post<VehicleEntry>(`/vehicle-entries/${id}/check-out`, {}),
  get: (id: string) =>
    apiClient.get<VehicleEntry>(`/vehicle-entries/${id}`),
};
