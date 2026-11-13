'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  reservationsApi,
  parseReservationApiError,
  validateEditReservation,
  type Reservation,
  type AvailableSpace,
  type EditValidationErrors,
} from '@/lib/reservationsApi';
import styles from './page.module.css';

export default function EditReservationPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const router = useRouter();

  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [loadingReservation, setLoadingReservation] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [timeWindowStart, setTimeWindowStart] = useState('');
  const [timeWindowEnd, setTimeWindowEnd] = useState('');
  const [availableSpaces, setAvailableSpaces] = useState<AvailableSpace[] | null>(null);
  const [loadingSpaces, setLoadingSpaces] = useState(false);
  const [spacesError, setSpacesError] = useState<string | null>(null);
  const [parkingSpaceId, setParkingSpaceId] = useState('');
  const [fieldErrors, setFieldErrors] = useState<EditValidationErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const loadReservation = useCallback(async () => {
    setLoadingReservation(true);
    setFetchError(null);
    try {
      const data = await reservationsApi.getReservation(id);
      setReservation(data);
      setTimeWindowStart(data.timeWindowStart.slice(0, 16));
      setTimeWindowEnd(data.timeWindowEnd.slice(0, 16));
      setParkingSpaceId(data.parkingSpaceId);
    } catch (err) {
      const { status } = parseReservationApiError(err);
      if (status === 404) {
        setFetchError('Reservation not found.');
      } else {
        setFetchError('Failed to load reservation.');
      }
    } finally {
      setLoadingReservation(false);
    }
  }, [id]);

  useEffect(() => {
    loadReservation();
  }, [loadReservation]);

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
    const errors = validateEditReservation(timeWindowStart, timeWindowEnd, parkingSpaceId);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      await reservationsApi.updateReservation(id, {
        parkingSpaceId: parkingSpaceId.trim(),
        timeWindowStart,
        timeWindowEnd,
      });
      setSubmitSuccess(true);
      setTimeout(() => router.push(`/reservation-detail/${id}`), 1200);
    } catch (err) {
      const { status, message } = parseReservationApiError(err);
      if (status === 409) {
        setFormError(message || 'Overlapping time window or reservation not active.');
        fetchAvailableSpaces();
      } else if (status === 400) {
        setFormError(message || 'Invalid reservation data. Please check your inputs.');
      } else if (status === 404) {
        setFormError('Reservation or parking space not found.');
      } else {
        setFormError('Failed to update reservation. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingReservation) {
    return (
      <div className={styles.page} data-testid="edit-reservation-page">
        <p className={styles.muted} data-testid="reservation-loading">
          Loading…
        </p>
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className={styles.page} data-testid="edit-reservation-page">
        <div className={styles.errorBox} role="alert" data-testid="reservation-fetch-error">
          {fetchError}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page} data-testid="edit-reservation-page">
      <div className={styles.header}>
        <button
          onClick={() => router.push(`/reservation-detail/${id}`)}
          className={styles.backButton}
          data-testid="back-button"
        >
          ← Back to Detail
        </button>
        <h1 className={styles.title}>Edit Reservation</h1>
        {reservation && (
          <p className={styles.description}>
            Editing reservation for <strong>{reservation.licensePlate}</strong>
          </p>
        )}
      </div>

      {submitSuccess && (
        <div className={styles.successBanner} role="status" data-testid="submit-success">
          Reservation updated successfully. Redirecting…
        </div>
      )}

      <div className={styles.card}>
        <form
          onSubmit={handleSubmit}
          className={styles.form}
          data-testid="edit-reservation-form"
          noValidate
        >
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>New Time Window</legend>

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

          {formError && (
            <p className={styles.error} role="alert" data-testid="form-error">
              {formError}
            </p>
          )}

          <div className={styles.actions}>
            <button
              type="submit"
              className={styles.button}
              disabled={submitting || !parkingSpaceId}
              data-testid="edit-reservation-submit"
            >
              {submitting ? 'Saving…' : 'Save Changes'}
            </button>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={() => router.push(`/reservation-detail/${id}`)}
              disabled={submitting}
              data-testid="cancel-edit-button"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
