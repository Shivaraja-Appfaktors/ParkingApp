'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { reservationsApi, parseReservationApiError, type Reservation } from '@/lib/reservationsApi';
import styles from './page.module.css';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

function statusClass(status: string): string {
  if (status === 'active') return styles.statusActive;
  if (status === 'cancelled') return styles.statusCancelled;
  if (status === 'honored') return styles.statusHonored;
  return styles.statusDefault;
}

export default function ReservationDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const router = useRouter();

  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [honouring, setHonouring] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const loadReservation = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await reservationsApi.getReservation(id);
      setReservation(data);
    } catch (err) {
      const { status } = parseReservationApiError(err);
      if (status === 404) {
        setFetchError('Reservation not found.');
      } else {
        setFetchError('Failed to load reservation details.');
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadReservation();
  }, [loadReservation]);

  async function handleCancel() {
    setActionError(null);
    setActionSuccess(null);
    setCancelling(true);
    try {
      const updated = await reservationsApi.cancelReservation(id);
      setReservation(updated);
      setActionSuccess('Reservation cancelled successfully.');
    } catch (err) {
      const { status, message } = parseReservationApiError(err);
      if (status === 409) {
        setActionError(message || 'Reservation not active. Cannot cancel.');
        await loadReservation();
      } else if (status === 404) {
        setActionError('Reservation not found.');
      } else {
        setActionError('Failed to cancel reservation. Please try again.');
      }
    } finally {
      setCancelling(false);
    }
  }

  async function handleHonor() {
    setActionError(null);
    setActionSuccess(null);
    setHonouring(true);
    try {
      const updated = await reservationsApi.honorReservation(id);
      setReservation(updated);
      setActionSuccess('Reservation honored successfully.');
    } catch (err) {
      const { status, message } = parseReservationApiError(err);
      if (status === 409) {
        setActionError(message || 'Reservation not active. Cannot honor.');
        await loadReservation();
      } else if (status === 404) {
        setActionError('Reservation not found.');
      } else {
        setActionError('Failed to honor reservation. Please try again.');
      }
    } finally {
      setHonouring(false);
    }
  }

  const isActive = reservation?.status === 'active';
  const actioning = cancelling || honouring;

  return (
    <div className={styles.page} data-testid="reservation-detail-page">
      <div className={styles.header}>
        <button onClick={() => router.back()} className={styles.backButton} data-testid="back-button">
          ← Back
        </button>
        <h1 className={styles.title}>Reservation Detail</h1>
      </div>

      {loading && (
        <p className={styles.muted} data-testid="reservation-loading">
          Loading…
        </p>
      )}

      {fetchError && (
        <div className={styles.errorBox} role="alert" data-testid="reservation-fetch-error">
          {fetchError}
        </div>
      )}

      {actionSuccess && (
        <div className={styles.successBanner} role="status" data-testid="action-success">
          {actionSuccess}
        </div>
      )}

      {actionError && (
        <div className={styles.errorBox} role="alert" data-testid="action-error">
          {actionError}
        </div>
      )}

      {!loading && !fetchError && reservation && (
        <>
          <section className={styles.card} data-testid="reservation-details">
            <div className={styles.cardHeader}>
              <h2 className={styles.sectionTitle}>Details</h2>
              <span className={`${styles.statusBadge} ${statusClass(reservation.status)}`} data-testid="reservation-status">
                {reservation.status}
              </span>
            </div>
            <dl className={styles.details}>
              <dt className={styles.dt}>License Plate</dt>
              <dd className={styles.dd} data-testid="reservation-license-plate">
                {reservation.licensePlate}
              </dd>

              <dt className={styles.dt}>Parking Space</dt>
              <dd className={styles.dd} data-testid="reservation-space-id">
                {reservation.parkingSpaceId}
              </dd>

              <dt className={styles.dt}>Start</dt>
              <dd className={styles.dd} data-testid="reservation-start">
                {formatDate(reservation.timeWindowStart)}
              </dd>

              <dt className={styles.dt}>End</dt>
              <dd className={styles.dd} data-testid="reservation-end">
                {formatDate(reservation.timeWindowEnd)}
              </dd>
            </dl>
          </section>

          {isActive && (
            <section className={styles.card} data-testid="reservation-actions">
              <h2 className={styles.sectionTitle}>Actions</h2>
              <p className={styles.hint}>
                These actions are only available while the reservation is active.
              </p>
              <div className={styles.actionButtons}>
                <Link
                  href={`/edit-reservation/${reservation.id}`}
                  className={styles.secondaryButton}
                  data-testid="edit-reservation-link"
                >
                  Edit Reservation
                </Link>
                <button
                  onClick={handleHonor}
                  className={styles.successButton}
                  disabled={actioning}
                  data-testid="honor-button"
                >
                  {honouring ? 'Honoring…' : 'Honor'}
                </button>
                <button
                  onClick={handleCancel}
                  className={styles.dangerButton}
                  disabled={actioning}
                  data-testid="cancel-button"
                >
                  {cancelling ? 'Cancelling…' : 'Cancel'}
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
