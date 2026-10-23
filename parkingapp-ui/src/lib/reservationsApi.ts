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
  status: 'active' | 'cancelled' | 'honored' | string;
}

export interface CreateReservationRequest {
  parkingSpaceId: string;
  licensePlate: string;
  timeWindowStart: string;
  timeWindowEnd: string;
}

export interface UpdateReservationRequest {
  parkingSpaceId: string;
  timeWindowStart: string;
  timeWindowEnd: string;
}

export interface EditValidationErrors {
  timeWindowStart?: string;
  timeWindowEnd?: string;
  parkingSpaceId?: string;
}

export function validateEditReservation(
  timeWindowStart: string,
  timeWindowEnd: string,
  parkingSpaceId: string,
): EditValidationErrors {
  const errors: EditValidationErrors = {};
  if (!timeWindowStart) {
    errors.timeWindowStart = 'Start time is required.';
  } else if (new Date(timeWindowStart) <= new Date()) {
    errors.timeWindowStart = 'Start time must be in the future.';
  }
  if (!timeWindowEnd) {
    errors.timeWindowEnd = 'End time is required.';
  } else if (timeWindowStart && new Date(timeWindowEnd) <= new Date(timeWindowStart)) {
    errors.timeWindowEnd = 'End time must be after start time.';
  }
  if (!parkingSpaceId.trim()) {
    errors.parkingSpaceId = 'Please select a parking space.';
  }
  return errors;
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
  getReservations: (status?: string) =>
    apiClient.get<Reservation[]>(
      status && status !== 'all' ? `/reservations?status=${encodeURIComponent(status)}` : '/reservations',
    ),
  getReservation: (id: string) =>
    apiClient.get<Reservation>(`/reservations/${id}`),
  cancelReservation: (id: string) =>
    apiClient.post<Reservation>(`/reservations/${id}/cancel`, {}),
  honorReservation: (id: string) =>
    apiClient.post<Reservation>(`/reservations/${id}/honor`, {}),
  updateReservation: (id: string, data: UpdateReservationRequest) =>
    apiClient.put<Reservation>(`/reservations/${id}`, data),
};
