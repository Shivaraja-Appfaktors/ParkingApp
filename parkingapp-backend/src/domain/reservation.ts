export const RESERVATION_STATUS = ['pending', 'active', 'cancelled', 'completed'] as const;
export type ReservationStatus = (typeof RESERVATION_STATUS)[number];

export interface Reservation {
  id: string;
  parkingSpaceId: string;
  licensePlate: string;
  status: ReservationStatus;
  startTime: Date;
  endTime: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface AvailableSpaceInfo {
  id: string;
  spaceNumber: string;
  spaceType: string;
  location: string | null;
  status: string;
}
