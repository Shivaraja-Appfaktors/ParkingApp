'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  vehicleEntryApi,
  validateCheckIn,
  parseVehicleEntryApiError,
  type CheckInValidationErrors,
} from '@/lib/vehicleEntryApi';
import styles from './page.module.css';

export default function VehicleCheckInPage() {
  const router = useRouter();
  const [licensePlate, setLicensePlate] = useState('');
  const [parkingSpaceId, setParkingSpaceId] = useState('');
  const [fieldErrors, setFieldErrors] = useState<CheckInValidationErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const errors = validateCheckIn(licensePlate, parkingSpaceId);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const entry = await vehicleEntryApi.checkIn({
        licensePlate: licensePlate.trim().toUpperCase(),
        parkingSpaceId: parkingSpaceId.trim(),
      });
      router.push(`/vehicle-entry-detail/${entry.id}`);
    } catch (err) {
      const { status, message } = parseVehicleEntryApiError(err);
      if (status === 409) {
        setFormError(message || 'Vehicle already has an open entry or space is not available.');
      } else if (status === 400) {
        setFormError(message || 'Invalid check-in data. Please check your inputs.');
      } else {
        setFormError('Failed to check in vehicle. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page} data-testid="vehicle-check-in-page">
      <div className={styles.header}>
        <h1 className={styles.title}>Vehicle Check-In</h1>
        <p className={styles.description}>
          Register a vehicle entry by providing its license plate and assigned parking space.
        </p>
      </div>

      <div className={styles.card}>
        <form
          onSubmit={handleSubmit}
          className={styles.form}
          data-testid="vehicle-check-in-form"
          noValidate
        >
          <div className={styles.field}>
            <label htmlFor="license-plate" className={styles.label}>
              License Plate
            </label>
            <input
              id="license-plate"
              type="text"
              value={licensePlate}
              onChange={(e) => setLicensePlate(e.target.value)}
              placeholder="e.g. ABC-123"
              className={styles.input}
              data-testid="license-plate-input"
              disabled={submitting}
              aria-describedby={fieldErrors.licensePlate ? 'plate-error' : undefined}
              autoComplete="off"
            />
            {fieldErrors.licensePlate && (
              <p className={styles.fieldError} id="plate-error" role="alert">
                {fieldErrors.licensePlate}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="parking-space-id" className={styles.label}>
              Parking Space ID
            </label>
            <input
              id="parking-space-id"
              type="text"
              value={parkingSpaceId}
              onChange={(e) => setParkingSpaceId(e.target.value)}
              placeholder="e.g. 123e4567-e89b-12d3-a456-426614174000"
              className={styles.input}
              data-testid="parking-space-id-input"
              disabled={submitting}
              aria-describedby={fieldErrors.parkingSpaceId ? 'space-error' : undefined}
              autoComplete="off"
            />
            {fieldErrors.parkingSpaceId && (
              <p className={styles.fieldError} id="space-error" role="alert">
                {fieldErrors.parkingSpaceId}
              </p>
            )}
          </div>

          {formError && (
            <p className={styles.error} role="alert" data-testid="check-in-error">
              {formError}
            </p>
          )}

          <div className={styles.actions}>
            <button
              type="submit"
              className={styles.button}
              disabled={submitting}
              data-testid="check-in-submit"
            >
              {submitting ? 'Checking In…' : 'Check In Vehicle'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
