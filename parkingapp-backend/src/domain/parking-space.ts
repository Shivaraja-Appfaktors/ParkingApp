export const SPACE_STATUS = ['Free', 'Occupied', 'Reserved'] as const;
export type SpaceStatus = (typeof SPACE_STATUS)[number];

export const SPACE_TYPE = ['Standard', 'Compact', 'Handicapped', 'EV'] as const;
export type SpaceType = (typeof SPACE_TYPE)[number];

export interface ParkingSpace {
  id: string;
  parkingLotId: string;
  spaceNumber: string;
  spaceType: SpaceType;
  location: string | null;
  status: SpaceStatus;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}
