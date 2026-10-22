import { z } from 'zod';
import { Reservation, AvailableSpaceInfo } from '../domain/reservation';
import { NotFoundError } from '../errors';
import { IReservationRepository, getReservationRepository } from '../repositories/reservation.repository';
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

export type FindAvailableSpacesQuery = z.infer<typeof findAvailableSpacesQuerySchema>;
export type BookReservationInput = z.infer<typeof bookReservationSchema>;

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
}

export function createReservationService(): ReservationService {
  return new ReservationService(getReservationRepository(), getParkingSpaceClient());
}
