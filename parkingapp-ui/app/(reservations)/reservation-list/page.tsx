'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { reservationsApi, parseReservationApiError, type Reservation } from '@/lib/reservationsApi';
import styles from './page.module.css';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'honored', label: 'Honored' },
];

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

function statusClass(status: string): string {
  if (status === 'active') return styles.statusActive;
  if (status === 'cancelled') return styles.statusCancelled;
  if (status === 'honored') return styles.statusHonored;
  return styles.statusDefault;
}

export default function ReservationListPage() {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');

  const loadReservations = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await reservationsApi.getReservations(statusFilter);
      setReservations(data);
    } catch (err) {
      const { status } = parseReservationApiError(err);
      if (status === 400) {
        setFetchError('Invalid filter. Please try a different status.');
      } else {
        setFetchError('Failed to load reservations. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadReservations();
  }, [loadReservations]);

  return (
    <div className={styles.page} data-testid="reservation-list-page">
      <div className={styles.header}>
        <div className={styles.headerRow}>
          <h1 className={styles.title}>Reservation List</h1>
          <Link href="/book-reservation" className={styles.primaryButton} data-testid="book-reservation-link">
            Book Reservation
          </Link>
        </div>
        <p className={styles.description}>
          View and manage parking reservations. Click a row to see details, cancel, or honor a reservation.
        </p>
      </div>

      <div className={styles.toolbar}>
        <label htmlFor="status-filter" className={styles.filterLabel}>
          Status:
        </label>
        <select
          id="status-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={styles.filterSelect}
          data-testid="status-filter"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {loading && (
        <p className={styles.muted} data-testid="reservations-loading">
          Loading…
        </p>
      )}

      {fetchError && (
        <div className={styles.errorBox} role="alert" data-testid="reservations-error">
          {fetchError}
        </div>
      )}

      {!loading && !fetchError && (
        <>
          {reservations.length === 0 ? (
            <div className={styles.empty} data-testid="reservations-empty">
              <p>No reservations found{statusFilter !== 'all' ? ` with status "${statusFilter}"` : ''}.</p>
            </div>
          ) : (
            <div className={styles.tableWrapper} data-testid="reservations-table">
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th className={styles.th}>License Plate</th>
                    <th className={styles.th}>Space</th>
                    <th className={styles.th}>Start</th>
                    <th className={styles.th}>End</th>
                    <th className={styles.th}>Status</th>
                    <th className={styles.th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reservations.map((r) => (
                    <tr key={r.id} className={styles.tr} data-testid={`reservation-row-${r.id}`}>
                      <td className={styles.td} data-testid="reservation-license-plate">
                        {r.licensePlate}
                      </td>
                      <td className={styles.td} data-testid="reservation-space">
                        {r.parkingSpaceId}
                      </td>
                      <td className={styles.td}>{formatDate(r.timeWindowStart)}</td>
                      <td className={styles.td}>{formatDate(r.timeWindowEnd)}</td>
                      <td className={styles.td}>
                        <span className={`${styles.statusBadge} ${statusClass(r.status)}`} data-testid="reservation-status">
                          {r.status}
                        </span>
                      </td>
                      <td className={styles.td}>
                        <Link
                          href={`/reservation-detail/${r.id}`}
                          className={styles.actionLink}
                          data-testid={`detail-link-${r.id}`}
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
