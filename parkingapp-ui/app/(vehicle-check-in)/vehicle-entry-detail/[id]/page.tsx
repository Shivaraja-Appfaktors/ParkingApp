'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  vehicleEntryApi,
  parseVehicleEntryApiError,
  type VehicleEntry,
} from '@/lib/vehicleEntryApi';
import styles from './page.module.css';

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString();
}

export default function VehicleEntryDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const router = useRouter();

  const [entry, setEntry] = useState<VehicleEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkOutError, setCheckOutError] = useState<string | null>(null);
  const [checkOutSuccess, setCheckOutSuccess] = useState(false);

  const loadEntry = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await vehicleEntryApi.get(id);
      setEntry(data);
    } catch (err) {
      const { status } = parseVehicleEntryApiError(err);
      if (status === 404 || status === 501) {
        setFetchError('Vehicle entry not found.');
      } else {
        setFetchError('Failed to load vehicle entry.');
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadEntry();
  }, [loadEntry]);

  async function handleCheckOut() {
    setCheckOutError(null);
    setCheckingOut(true);
    try {
      const updated = await vehicleEntryApi.checkOut(id);
      setEntry(updated);
      setCheckOutSuccess(true);
    } catch (err) {
      const { status, message } = parseVehicleEntryApiError(err);
      if (status === 409) {
        setCheckOutError(message || 'Entry is already closed.');
      } else if (status === 404) {
        setCheckOutError('Vehicle entry not found.');
      } else {
        setCheckOutError('Failed to check out vehicle. Please try again.');
      }
    } finally {
      setCheckingOut(false);
    }
  }

  return (
    <div className={styles.page} data-testid="vehicle-entry-detail-page">
      <div className={styles.header}>
        <button
          onClick={() => router.back()}
          className={styles.backButton}
          data-testid="back-button"
        >
          ← Back
        </button>
        <h1 className={styles.title}>Vehicle Entry Detail</h1>
      </div>

      {loading && (
        <p className={styles.muted} data-testid="entry-loading">
          Loading…
        </p>
      )}

      {fetchError && (
        <div className={styles.errorBox} role="alert" data-testid="entry-fetch-error">
          {fetchError}
        </div>
      )}

      {checkOutSuccess && (
        <div className={styles.successBanner} role="status" data-testid="checkout-success">
          Vehicle checked out successfully.
        </div>
      )}

      {!loading && !fetchError && entry && (
        <>
          <section className={styles.card} data-testid="entry-details">
            <h2 className={styles.sectionTitle}>Entry Information</h2>
            <dl className={styles.details}>
              <dt className={styles.dt}>License Plate</dt>
              <dd className={styles.dd} data-testid="entry-license-plate">
                {entry.licensePlate}
              </dd>

              <dt className={styles.dt}>Space ID</dt>
              <dd className={styles.dd} data-testid="entry-space-id">
                {entry.spaceId ?? '—'}
              </dd>

              <dt className={styles.dt}>Status</dt>
              <dd className={styles.dd}>
                <span
                  className={entry.status === 'open' ? styles.statusOpen : styles.statusClosed}
                  data-testid="entry-status"
                >
                  {entry.status === 'open' ? 'Open' : 'Closed'}
                </span>
              </dd>

              <dt className={styles.dt}>Checked In</dt>
              <dd className={styles.dd} data-testid="entry-checked-in-at">
                {formatDate(entry.checkedInAt)}
              </dd>

              <dt className={styles.dt}>Checked Out</dt>
              <dd className={styles.dd} data-testid="entry-checked-out-at">
                {formatDate(entry.checkedOutAt)}
              </dd>
            </dl>
          </section>

          {entry.status === 'open' && (
            <section className={styles.card}>
              <h2 className={styles.sectionTitle}>Actions</h2>

              {checkOutError && (
                <p className={styles.error} role="alert" data-testid="checkout-error">
                  {checkOutError}
                </p>
              )}

              <button
                onClick={handleCheckOut}
                className={styles.dangerButton}
                disabled={checkingOut}
                data-testid="check-out-button"
              >
                {checkingOut ? 'Checking Out…' : 'Check Out Vehicle'}
              </button>
            </section>
          )}
        </>
      )}
    </div>
  );
}
