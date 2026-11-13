'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  reservationsApi,
  validateBooking,
  parseReservationApiError,
  type BookingValidationErrors,
  type AvailableSpace,
} from '@/lib/reservationsApi';
import styles from './page.module.css';

export default function BookReservationPage() {
  const router = useRouter();

  const [timeWindowStart, setTimeWindowStart] = useState('');
  const [timeWindowEnd, setTimeWindowEnd] = useState('');
  const [availableSpaces, setAvailableSpaces] = useState<AvailableSpace[] | null>(null);
  const [loadingSpaces, setLoadingSpaces] = useState(false);
  const [spacesError, setSpacesError] = useState<string | null>(null);

  const [parkingSpaceId, setParkingSpaceId] = useState('');
  const [licensePlate, setLicensePlate] = useState('');
  const [fieldErrors, setFieldErrors] = useState<BookingValidationErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function fetchAvailableSpaces() {
    if (!timeWindowStart || !timeWindowEnd) return;
    setSpacesError(null);
    setLoadingSpaces(true);
    setParkingSpaceId('');
    try {
      const spaces = await reservationsApi.getAvailableSpaces(timeWindowStart, timeWindowEnd);
      setAvailableSpaces(spaces);
    } catch (err) {
      const { status, message } = parseReservationApiError(err);
      if (status === 400) {
        setSpacesError(message || 'Invalid time window.');
      } else {
        setSpacesError('Failed to load available spaces. Please try again.');
      }
      setAvailableSpaces(null);
    } finally {
      setLoadingSpaces(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const errors = validateBooking(timeWindowStart, timeWindowEnd, parkingSpaceId, licensePlate);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      await reservationsApi.createReservation({
        parkingSpaceId: parkingSpaceId.trim(),
        licensePlate: licensePlate.trim().toUpperCase(),
        timeWindowStart,
        timeWindowEnd,
      });
      router.push('/reservations');
    } catch (err) {
      const { status, message } = parseReservationApiError(err);
      if (status === 409) {
        setFormError('Space already reserved for an overlapping time window.');
        fetchAvailableSpaces();
      } else if (status === 400) {
        setFormError(message || 'Invalid booking data. Please check your inputs.');
      } else if (status === 404) {
        setFormError('Parking space not found. Please select another space.');
      } else {
        setFormError('Failed to create reservation. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page} data-testid="book-reservation-page">
      <div className={styles.header}>
        <h1 className={styles.title}>Book Reservation</h1>
        <p className={styles.description}>
          Select a time window to find available parking spaces and book your reservation.
        </p>
      </div>

      <div className={styles.card}>
        <form
          onSubmit={handleSubmit}
          className={styles.form}
          data-testid="book-reservation-form"
          noValidate
        >
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Time Window</legend>

            <div className={styles.field}>
              <label htmlFor="time-window-start" className={styles.label}>
                Start Date &amp; Time
              </label>
              <input
                id="time-window-start"
                type="datetime-local"
                value={timeWindowStart}
                onChange={(e) => {
                  setTimeWindowStart(e.target.value);
                  setAvailableSpaces(null);
                }}
                className={styles.input}
                data-testid="time-window-start-input"
                disabled={submitting}
                aria-describedby={fieldErrors.timeWindowStart ? 'start-error' : undefined}
              />
              {fieldErrors.timeWindowStart && (
                <p className={styles.fieldError} id="start-error" role="alert">
                  {fieldErrors.timeWindowStart}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label htmlFor="time-window-end" className={styles.label}>
                End Date &amp; Time
              </label>
              <input
                id="time-window-end"
                type="datetime-local"
                value={timeWindowEnd}
                onChange={(e) => {
                  setTimeWindowEnd(e.target.value);
                  setAvailableSpaces(null);
                }}
                className={styles.input}
                data-testid="time-window-end-input"
                disabled={submitting}
                aria-describedby={fieldErrors.timeWindowEnd ? 'end-error' : undefined}
              />
              {fieldErrors.timeWindowEnd && (
                <p className={styles.fieldError} id="end-error" role="alert">
                  {fieldErrors.timeWindowEnd}
                </p>
              )}
            </div>

            <button
              type="button"
              className={styles.secondaryButton}
              onClick={fetchAvailableSpaces}
              disabled={!timeWindowStart || !timeWindowEnd || loadingSpaces || submitting}
              data-testid="find-spaces-button"
            >
              {loadingSpaces ? 'Finding Spaces…' : 'Find Available Spaces'}
            </button>
          </fieldset>

          {spacesError && (
            <p className={styles.error} role="alert" data-testid="spaces-error">
              {spacesError}
            </p>
          )}

          {availableSpaces !== null && (
            <div className={styles.spacesSection} data-testid="available-spaces-section">
              <h2 className={styles.sectionTitle}>Available Spaces</h2>
              {availableSpaces.length === 0 ? (
                <p className={styles.empty} data-testid="no-spaces-message">
                  No spaces available for this time window.
                </p>
              ) : (
                <div className={styles.spacesList} role="list" data-testid="spaces-list">
                  {availableSpaces.map((space) => (
                    <label
                      key={space.id}
                      className={`${styles.spaceItem} ${parkingSpaceId === space.id ? styles.selected : ''}`}
                      role="listitem"
                    >
                      <input
                        type="radio"
                        name="parkingSpaceId"
                        value={space.id}
                        checked={parkingSpaceId === space.id}
                        onChange={() => setParkingSpaceId(space.id)}
                        className={styles.radioInput}
                        data-testid={`space-radio-${space.id}`}
                      />
                      <span className={styles.spaceLabel}>
                        <span className={styles.spaceName}>{space.label || space.id}</span>
                        {space.location && (
                          <span className={styles.spaceMeta}>{space.location}</span>
                        )}
                        {space.type && (
                          <span className={styles.spaceType}>{space.type}</span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
              )}
              {fieldErrors.parkingSpaceId && (
                <p className={styles.fieldError} role="alert">
                  {fieldErrors.parkingSpaceId}
                </p>
              )}
            </div>
          )}

          {availableSpaces !== null && availableSpaces.length > 0 && (
            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>Booking Details</legend>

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

              {formError && (
                <p className={styles.error} role="alert" data-testid="booking-error">
                  {formError}
                </p>
              )}

              <div className={styles.actions}>
                <button
                  type="submit"
                  className={styles.button}
                  disabled={submitting || !parkingSpaceId}
                  data-testid="book-reservation-submit"
                >
                  {submitting ? 'Booking…' : 'Book Reservation'}
                </button>
              </div>
            </fieldset>
          )}
        </form>
      </div>
    </div>
  );
}
