import { apiClient } from './apiClient';

export interface AvailableSpace {
  id: string;
  label: string;
  location: string;
  type: string;
}

export interface Reservation {
  id: string;
  parkingSpaceId: string;
  licensePlate: string;
  timeWindowStart: string;
  timeWindowEnd: string;
  status: string;
}

export interface CreateReservationRequest {
  parkingSpaceId: string;
  licensePlate: string;
  timeWindowStart: string;
  timeWindowEnd: string;
}

export interface BookingValidationErrors {
  timeWindowStart?: string;
  timeWindowEnd?: string;
  parkingSpaceId?: string;
  licensePlate?: string;
}

export function timeWindowInFuture(timeWindowStart: string): boolean {
  return !!timeWindowStart && new Date(timeWindowStart) > new Date();
}

export function timeWindowStartBeforeEnd(timeWindowStart: string, timeWindowEnd: string): boolean {
  return !!timeWindowStart && !!timeWindowEnd && new Date(timeWindowStart) < new Date(timeWindowEnd);
}

export function parkingSpaceIdRequired(parkingSpaceId: string): boolean {
  return !!parkingSpaceId.trim();
}

export function licensePlateRequired(licensePlate: string): boolean {
  return !!licensePlate.trim();
}

export function validateBooking(
  timeWindowStart: string,
  timeWindowEnd: string,
  parkingSpaceId: string,
  licensePlate: string,
): BookingValidationErrors {
  const errors: BookingValidationErrors = {};

  if (!timeWindowStart) {
    errors.timeWindowStart = 'Start time is required.';
  } else if (!timeWindowInFuture(timeWindowStart)) {
    errors.timeWindowStart = 'Time window must start in the future.';
  }

  if (!timeWindowEnd) {
    errors.timeWindowEnd = 'End time is required.';
  } else if (timeWindowStart && !timeWindowStartBeforeEnd(timeWindowStart, timeWindowEnd)) {
    errors.timeWindowEnd = 'End time must be after start time.';
  }

  if (!parkingSpaceIdRequired(parkingSpaceId)) {
    errors.parkingSpaceId = 'Please select a parking space.';
  }

  if (!licensePlateRequired(licensePlate)) {
    errors.licensePlate = 'License plate is required.';
  }

  return errors;
}

export function parseReservationApiError(err: unknown): { status: number; message: string } {
  if (err instanceof Error) {
    const match = err.message.match(/^API (\d+): ([\s\S]*)$/);
    if (match) {
      return { status: parseInt(match[1], 10), message: match[2].trim() };
    }
    return { status: 0, message: err.message };
  }
  return { status: 0, message: 'Unknown error' };
}

export const reservationsApi = {
  getAvailableSpaces: (timeWindowStart: string, timeWindowEnd: string) =>
    apiClient.get<AvailableSpace[]>(
      `/available-spaces?timeWindowStart=${encodeURIComponent(timeWindowStart)}&timeWindowEnd=${encodeURIComponent(timeWindowEnd)}`,
    ),
  createReservation: (data: CreateReservationRequest) =>
    apiClient.post<Reservation>('/reservations', data),
};
