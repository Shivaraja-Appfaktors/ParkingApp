import { z } from 'zod';
import { VehicleEntry, EntryStatus } from '../domain/vehicle-entry';
import { NotFoundError } from '../errors';
import {
  IVehicleEntryRepository,
  getVehicleEntryRepository,
  KeysetCursor,
  ListOptions,
  SearchOptions,
  PagedResult,
} from '../repositories/vehicle-entry.repository';
import {
  IParkingSpaceClient,
  getParkingSpaceClient,
} from '../clients/parking-space.client';

// licensePlateFormatValid: 2-20 chars, uppercase letters/digits, hyphens and spaces allowed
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

export const getEntryByIdSchema = z.object({
  id: z.string().uuid('Invalid vehicle entry id'),
});

export const listQuerySchema = z.object({
  status: z.enum(['open', 'closed'] as const).optional(),
  pageSize: z.coerce
    .number()
    .int()
    .min(1, 'pageSizeWithinLimit')
    .max(100, 'pageSizeWithinLimit')
    .default(20),
  cursor: z.string().optional(),
});

export const searchQuerySchema = z
  .object({
    licensePlate: z
      .string()
      .min(1)
      .transform((v) => v.toUpperCase().trim())
      .refine((v) => LICENSE_PLATE_REGEX.test(v), 'licensePlateFormatValid')
      .optional(),
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
    pageSize: z.coerce
      .number()
      .int()
      .min(1, 'pageSizeWithinLimit')
      .max(100, 'pageSizeWithinLimit')
      .default(20),
    cursor: z.string().optional(),
  })
  .refine(
    (d) => {
      if (!d.dateFrom || !d.dateTo) return true;
      const from = new Date(d.dateFrom);
      const to = new Date(d.dateTo);
      if (isNaN(from.getTime()) || isNaN(to.getTime())) return true;
      return from <= to;
    },
    { message: 'dateRangeValid', path: ['dateTo'] }
  );

export type CheckInInput = z.infer<typeof checkInSchema>;

export function decodeCursor(encoded: string): KeysetCursor | null {
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8')) as KeysetCursor;
    if (typeof decoded.checkedInAt !== 'string' || typeof decoded.entryId !== 'string') return null;
    return decoded;
  } catch {
    return null;
  }
}

export class VehicleEntryTrackingService {
  constructor(
    private readonly entryRepo: IVehicleEntryRepository,
    private readonly spaceClient: IParkingSpaceClient
  ) {}

  async checkInVehicle(input: CheckInInput): Promise<VehicleEntry> {
    const space = await this.spaceClient.findById(input.parkingSpaceId);
    if (!space) throw new NotFoundError('Parking space not found');
    return this.entryRepo.checkIn({
      licensePlate: input.licensePlate,
      spaceId: input.parkingSpaceId,
    });
  }

  async checkOutVehicle(entryId: string): Promise<VehicleEntry> {
    return this.entryRepo.checkOut(entryId);
  }

  async getEntryById(id: string): Promise<VehicleEntry | null> {
    return this.entryRepo.findById(id);
  }

  async listEntries(opts: ListOptions): Promise<PagedResult<VehicleEntry>> {
    return this.entryRepo.listEntries(opts);
  }

  async searchEntries(opts: SearchOptions): Promise<PagedResult<VehicleEntry>> {
    return this.entryRepo.searchEntries(opts);
  }
}

export function createVehicleEntryTrackingService(): VehicleEntryTrackingService {
  return new VehicleEntryTrackingService(
    getVehicleEntryRepository(),
    getParkingSpaceClient()
  );
}
