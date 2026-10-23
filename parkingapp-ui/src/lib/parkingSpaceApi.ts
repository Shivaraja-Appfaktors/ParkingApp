import { apiClient } from './apiClient';

export interface ParkingLot {
  id: string;
  name: string;
  createdAt: string;
}

export type SpaceType = 'Standard' | 'Compact' | 'Accessible' | 'Electric';
export type SpaceStatus = 'Free' | 'Occupied' | 'Reserved';

export interface ParkingSpace {
  id: string;
  lotId: string;
  lotName?: string;
  spaceNumber: string;
  spaceType: SpaceType;
  location: string;
  active: boolean;
  status: SpaceStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface ParkingLotCreateRequest {
  name: string;
}

export interface ParkingSpaceCreateRequest {
  lotId: string;
  spaceNumber: string;
  spaceType: SpaceType;
  location: string;
}

export interface ParkingSpaceUpdateRequest {
  spaceNumber: string;
  spaceType: SpaceType;
  location: string;
}

export function parseParkingApiError(err: unknown): { status: number; message: string } {
  if (err instanceof Error) {
    const match = err.message.match(/^API (\d+): ([\s\S]*)$/);
    if (match) {
      return { status: parseInt(match[1], 10), message: match[2].trim() };
    }
    return { status: 0, message: err.message };
  }
  return { status: 0, message: 'Unknown error' };
}

export const parkingLotApi = {
  list: () => apiClient.get<ParkingLot[]>('/parking-lots'),
  create: (data: ParkingLotCreateRequest) => apiClient.post<ParkingLot>('/parking-lots', data),
};

export const parkingSpaceApi = {
  list: () => apiClient.get<ParkingSpace[]>('/parking-spaces'),
  get: (id: string) => apiClient.get<ParkingSpace>(`/parking-spaces/${id}`),
  create: (data: ParkingSpaceCreateRequest) =>
    apiClient.post<ParkingSpace>('/parking-spaces', data),
  update: (id: string, data: ParkingSpaceUpdateRequest) =>
    apiClient.put<ParkingSpace>(`/parking-spaces/${id}`, data),
  activate: (id: string) => apiClient.post<void>(`/parking-spaces/${id}/activate`, {}),
  deactivate: (id: string) => apiClient.post<void>(`/parking-spaces/${id}/deactivate`, {}),
};
