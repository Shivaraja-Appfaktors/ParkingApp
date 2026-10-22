import { z } from 'zod';
import { ParkingLot } from '../domain/parking-lot';
import { ParkingSpace, SPACE_TYPE } from '../domain/parking-space';
import { ConflictError, NotFoundError } from '../errors';
import {
  IParkingLotRepository,
  getParkingLotRepository,
} from '../repositories/parking-lot.repository';
import {
  IParkingSpaceRepository,
  getParkingSpaceRepository,
} from '../repositories/parking-space.repository';

export const createParkingLotSchema = z.object({
  name: z.string().min(1).max(100),
  location: z.string().max(255).optional().nullable(),
});

export const createParkingSpaceSchema = z.object({
  parkingLotId: z.string().uuid(),
  spaceNumber: z.string().min(1).max(20),
  spaceType: z.enum(SPACE_TYPE).optional().default('Standard'),
  location: z.string().max(255).optional().nullable(),
});

export const updateParkingSpaceSchema = z.object({
  spaceType: z.enum(SPACE_TYPE).optional(),
  location: z.string().max(255).optional().nullable(),
});

export const idParamSchema = z.object({
  id: z.string().uuid(),
});

export class ParkingSpaceManagementService {
  constructor(
    private readonly lotRepo: IParkingLotRepository,
    private readonly spaceRepo: IParkingSpaceRepository
  ) {}

  async createParkingLot(
    input: z.infer<typeof createParkingLotSchema>
  ): Promise<ParkingLot> {
    const existing = await this.lotRepo.findByName(input.name);
    if (existing) throw new ConflictError('Lot name already exists');
    return this.lotRepo.save({ name: input.name, location: input.location ?? null });
  }

  async listParkingLots(): Promise<ParkingLot[]> {
    return this.lotRepo.findAll();
  }

  async createParkingSpace(
    input: z.infer<typeof createParkingSpaceSchema>
  ): Promise<ParkingSpace> {
    const lot = await this.lotRepo.findById(input.parkingLotId);
    if (!lot) throw new NotFoundError('Parking lot not found');

    const existing = await this.spaceRepo.findByLotAndSpaceNumber(
      input.parkingLotId,
      input.spaceNumber
    );
    if (existing) throw new ConflictError('Space number already exists in this lot');

    return this.spaceRepo.save({
      parkingLotId: input.parkingLotId,
      spaceNumber: input.spaceNumber,
      spaceType: input.spaceType,
      location: input.location ?? null,
      status: 'Free',
      active: true,
    });
  }

  async updateParkingSpace(
    id: string,
    input: z.infer<typeof updateParkingSpaceSchema>
  ): Promise<ParkingSpace> {
    const space = await this.spaceRepo.findById(id);
    if (!space) throw new NotFoundError('Parking space not found');
    return this.spaceRepo.update({
      ...space,
      spaceType: input.spaceType ?? space.spaceType,
      location: input.location !== undefined ? (input.location ?? null) : space.location,
    });
  }

  async activateParkingSpace(id: string): Promise<ParkingSpace> {
    const space = await this.spaceRepo.findById(id);
    if (!space) throw new NotFoundError('Parking space not found');
    return this.spaceRepo.update({ ...space, active: true });
  }

  async deactivateParkingSpace(id: string): Promise<ParkingSpace> {
    const space = await this.spaceRepo.findById(id);
    if (!space) throw new NotFoundError('Parking space not found');
    if (space.status !== 'Free') throw new ConflictError('Space is occupied or reserved');
    return this.spaceRepo.update({ ...space, active: false });
  }

  async getParkingSpaceById(id: string): Promise<ParkingSpace> {
    const space = await this.spaceRepo.findById(id);
    if (!space) throw new NotFoundError('Parking space not found');
    return space;
  }
}

export function createParkingSpaceManagementService(): ParkingSpaceManagementService {
  return new ParkingSpaceManagementService(
    getParkingLotRepository(),
    getParkingSpaceRepository()
  );
}
