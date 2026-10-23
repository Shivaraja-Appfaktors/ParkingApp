import { z } from 'zod';
import { Reservation, AvailableSpaceInfo, RESERVATION_STATUS } from '../domain/reservation';
import { NotFoundError } from '../errors';
import {
  IReservationRepository,
  getReservationRepository,
  ListReservationsFilters,
  HonorResult,
} from '../repositories/reservation.repository';
import { IParkingSpaceClient, getParkingSpaceClient } from '../clients/parking-space.client';

const LICENSE_PLATE_REGEX = /^[A-Z0-9][A-Z0-9 \-]{0,18}[A-Z0-9]$|^[A-Z0-9]$/;

export const findAvailableSpacesQuerySchema = z
  .object({
    startTime: z
      .string({ required_error: 'timeWindowStartRequired' })
      .datetime({ message: 'timeWindowStartBeforeEnd' }),
    endTime: z
      .string({ required_error: 'timeWindowEndRequired' })
      .datetime({ message: 'timeWindowStartBeforeEnd' }),
  })
  .refine((data) => new Date(data.startTime) > new Date(), {
    message: 'timeWindowInFuture',
    path: ['startTime'],
  })
  .refine((data) => new Date(data.endTime) > new Date(data.startTime), {
    message: 'timeWindowStartBeforeEnd',
    path: ['endTime'],
  });

export const bookReservationSchema = z
  .object({
    parkingSpaceId: z
      .string({ required_error: 'parkingSpaceIdRequired' })
      .uuid('parkingSpaceIdRequired'),
    licensePlate: z
      .string({ required_error: 'licensePlateRequired' })
      .min(1, 'licensePlateRequired')
      .max(20)
      .transform((v) => v.toUpperCase().trim())
      .refine((v) => LICENSE_PLATE_REGEX.test(v), 'licensePlateFormatValid'),
    startTime: z
      .string({ required_error: 'timeWindowStartRequired' })
      .datetime({ message: 'timeWindowStartBeforeEnd' }),
    endTime: z
      .string({ required_error: 'timeWindowEndRequired' })
      .datetime({ message: 'timeWindowStartBeforeEnd' }),
  })
  .refine((data) => new Date(data.startTime) > new Date(), {
    message: 'timeWindowInFuture',
    path: ['startTime'],
  })
  .refine((data) => new Date(data.endTime) > new Date(data.startTime), {
    message: 'timeWindowStartBeforeEnd',
    path: ['endTime'],
  });

export const idParamSchema = z.object({
  id: z.string({ required_error: 'reservationIdRequired' }).uuid('reservationIdRequired'),
});

export const modifyReservationSchema = z
  .object({
    startTime: z
      .string({ required_error: 'timeWindowStartRequired' })
      .datetime({ message: 'timeWindowStartBeforeEnd' }),
    endTime: z
      .string({ required_error: 'timeWindowEndRequired' })
      .datetime({ message: 'timeWindowStartBeforeEnd' }),
  })
  .refine((data) => new Date(data.startTime) > new Date(), {
    message: 'timeWindowInFuture',
    path: ['startTime'],
  })
  .refine((data) => new Date(data.endTime) > new Date(data.startTime), {
    message: 'timeWindowStartBeforeEnd',
    path: ['endTime'],
  });

export const listReservationsQuerySchema = z
  .object({
    status: z.enum(RESERVATION_STATUS).optional(),
    from: z.string().datetime({ message: 'dateRangeValid' }).optional(),
    to: z.string().datetime({ message: 'dateRangeValid' }).optional(),
    parkingSpaceId: z.string().uuid().optional(),
    page: z.string().regex(/^\d+$/).transform(Number).optional(),
    limit: z.string().regex(/^\d+$/).transform(Number).optional(),
  })
  .refine(
    (data) => !data.from || !data.to || new Date(data.from) <= new Date(data.to),
    { message: 'dateRangeValid', path: ['to'] }
  );

export type FindAvailableSpacesQuery = z.infer<typeof findAvailableSpacesQuerySchema>;
export type BookReservationInput = z.infer<typeof bookReservationSchema>;
export type ModifyReservationInput = z.infer<typeof modifyReservationSchema>;
export type ListReservationsQuery = z.infer<typeof listReservationsQuerySchema>;

export class ReservationService {
  constructor(
    private readonly repo: IReservationRepository,
    private readonly spaceClient: IParkingSpaceClient
  ) {}

  async findAvailableSpacesForTimeWindow(
    startTime: Date,
    endTime: Date
  ): Promise<AvailableSpaceInfo[]> {
    return this.repo.findAvailableSpaces(startTime, endTime);
  }

  async bookReservation(input: BookReservationInput): Promise<Reservation> {
    const space = await this.spaceClient.findById(input.parkingSpaceId);
    if (!space || !space.active) {
      throw new NotFoundError('Parking space not found');
    }
    return this.repo.create({
      parkingSpaceId: input.parkingSpaceId,
      licensePlate: input.licensePlate,
      startTime: new Date(input.startTime),
      endTime: new Date(input.endTime),
    });
  }

  async getReservationById(id: string): Promise<Reservation> {
    const reservation = await this.repo.findById(id);
    if (!reservation) throw new NotFoundError('Reservation not found');
    return reservation;
  }

  async listReservations(rawFilters: ListReservationsQuery): Promise<{ data: Reservation[]; total: number }> {
    const filters: ListReservationsFilters = {
      status: rawFilters.status,
      from: rawFilters.from ? new Date(rawFilters.from) : undefined,
      to: rawFilters.to ? new Date(rawFilters.to) : undefined,
      parkingSpaceId: rawFilters.parkingSpaceId,
      page: rawFilters.page ?? 1,
      limit: Math.min(rawFilters.limit ?? 20, 100),
    };
    return this.repo.findAll(filters);
  }

  async modifyReservation(id: string, input: ModifyReservationInput): Promise<Reservation> {
    return this.repo.update(id, {
      startTime: new Date(input.startTime),
      endTime: new Date(input.endTime),
    });
  }

  async cancelReservation(id: string): Promise<Reservation> {
    return this.repo.cancel(id);
  }

  async honorReservation(id: string): Promise<HonorResult> {
    return this.repo.honor(id);
  }
}

export function createReservationService(): ReservationService {
  return new ReservationService(getReservationRepository(), getParkingSpaceClient());
}
