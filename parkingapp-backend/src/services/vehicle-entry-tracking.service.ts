import { z } from 'zod';
import { VehicleEntry } from '../domain/vehicle-entry';
import { NotFoundError } from '../errors';
import {
  IVehicleEntryRepository,
  getVehicleEntryRepository,
} from '../repositories/vehicle-entry.repository';
import {
  IParkingSpaceClient,
  getParkingSpaceClient,
} from '../clients/parking-space.client';

// licensePlateFormatValid: 2-10 chars, letters/digits/hyphens/spaces, uppercase
const LICENSE_PLATE_REGEX = /^[A-Z0-9][A-Z0-9 \-]{0,18}[A-Z0-9]$|^[A-Z0-9]$/;

export const checkInSchema = z.object({
  licensePlate: z
    .string({ required_error: 'licensePlateRequired' })
    .min(1, 'licensePlateRequired')
    .transform((v) => v.toUpperCase().trim())
    .refine((v) => LICENSE_PLATE_REGEX.test(v), 'licensePlateFormatValid'),
  parkingSpaceId: z
    .string({ required_error: 'parkingSpaceIdRequired' })
    .uuid('parkingSpaceIdRequired'),
});

export const checkOutParamsSchema = z.object({
  id: z.string({ required_error: 'entryIdRequired' }).uuid('entryIdRequired'),
});

export type CheckInInput = z.infer<typeof checkInSchema>;

export class VehicleEntryTrackingService {
  constructor(
    private readonly entryRepo: IVehicleEntryRepository,
    private readonly spaceClient: IParkingSpaceClient
  ) {}

  async checkInVehicle(input: CheckInInput): Promise<VehicleEntry> {
    // Validate space exists (client-level pre-check → 404 before attempting check-in)
    const space = await this.spaceClient.findById(input.parkingSpaceId);
    if (!space) throw new NotFoundError('Parking space not found');

    // checkIn handles: unique-plate violation → 409, space-unavailable → 409
    return this.entryRepo.checkIn({
      licensePlate: input.licensePlate,
      spaceId: input.parkingSpaceId,
    });
  }

  async checkOutVehicle(entryId: string): Promise<VehicleEntry> {
    return this.entryRepo.checkOut(entryId);
  }
}

export function createVehicleEntryTrackingService(): VehicleEntryTrackingService {
  return new VehicleEntryTrackingService(
    getVehicleEntryRepository(),
    getParkingSpaceClient()
  );
}
