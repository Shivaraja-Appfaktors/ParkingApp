'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  vehicleEntryApi,
  validateEntrySearch,
  parseVehicleEntryApiError,
  type VehicleEntry,
  type EntryStatus,
} from '@/lib/vehicleEntryApi';
import styles from './page.module.css';

const STATUS_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
];

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString();
}

function isSearchMode(plate: string, dateFrom: string, dateTo: string): boolean {
  return !!(plate.trim() || dateFrom || dateTo);
}

function VehicleEntriesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [status, setStatus] = useState<string>(searchParams?.get('status') ?? '');
  const [plate, setPlate] = useState<string>(searchParams?.get('plate') ?? '');
  const [dateFrom, setDateFrom] = useState<string>(searchParams?.get('dateFrom') ?? '');
  const [dateTo, setDateTo] = useState<string>(searchParams?.get('dateTo') ?? '');

  const [entries, setEntries] = useState<VehicleEntry[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<{ licensePlate?: string; dateRange?: string }>({});
  const [loadingMore, setLoadingMore] = useState(false);

  const isFirstLoad = useRef(true);

  const fetchEntries = useCallback(
    async (cursor?: string) => {
      const errs = validateEntrySearch({ licensePlate: plate, dateFrom, dateTo });
      if (Object.keys(errs).length > 0) {
        setValidationErrors(errs);
        return;
      }
      setValidationErrors({});

      const appending = !!cursor;
      if (appending) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setEntries([]);
      }
      setFetchError(null);

      try {
        const params = {
          status: (status as EntryStatus) || undefined,
          cursor,
          limit: 20,
        };

        let page;
        if (isSearchMode(plate, dateFrom, dateTo)) {
          page = await vehicleEntryApi.search({
            ...params,
            licensePlate: plate.trim().toUpperCase() || undefined,
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined,
          });
        } else {
          page = await vehicleEntryApi.list(params);
        }

        setEntries((prev) => (appending ? [...prev, ...page.entries] : page.entries));
        setNextCursor(page.nextCursor);
      } catch (err) {
        const { status: s } = parseVehicleEntryApiError(err);
        if (s === 400) {
          setFetchError('Invalid search criteria. Please check your filters.');
        } else {
          setFetchError('Failed to load vehicle entries. Please try again.');
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [status, plate, dateFrom, dateTo],
  );

  useEffect(() => {
    if (isFirstLoad.current) {
      isFirstLoad.current = false;
      fetchEntries();
    }
  }, [fetchEntries]);

  function handleApplyFilters(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (plate.trim()) params.set('plate', plate.trim());
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    const qs = params.size > 0 ? `?${params.toString()}` : '';
    router.replace(`/vehicle-entries${qs}`, { scroll: false });
    fetchEntries();
  }

  function handleLoadMore() {
    if (nextCursor) {
      fetchEntries(nextCursor);
    }
  }

  return (
    <div className={styles.page} data-testid="vehicle-entries-page">
      <div className={styles.header}>
        <h1 className={styles.title}>Vehicle Entries</h1>
        <p className={styles.description}>
          Browse and search vehicle entry history. Click a row to view the full entry detail.
        </p>
      </div>

      <form className={styles.filterForm} onSubmit={handleApplyFilters} data-testid="search-form" noValidate>
        <div className={styles.filterRow}>
          <div className={styles.filterGroup}>
            <label htmlFor="status-filter" className={styles.filterLabel}>
              Status
            </label>
            <select
              id="status-filter"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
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

          <div className={styles.filterGroup}>
            <label htmlFor="plate-filter" className={styles.filterLabel}>
              License Plate
            </label>
            <input
              id="plate-filter"
              type="text"
              value={plate}
              onChange={(e) => setPlate(e.target.value)}
              placeholder="e.g. ABC123"
              className={`${styles.filterInput}${validationErrors.licensePlate ? ` ${styles.inputError}` : ''}`}
              data-testid="plate-filter"
              autoComplete="off"
            />
            {validationErrors.licensePlate && (
              <span className={styles.fieldError} role="alert" data-testid="plate-error">
                {validationErrors.licensePlate}
              </span>
            )}
          </div>

          <div className={styles.filterGroup}>
            <label htmlFor="date-from" className={styles.filterLabel}>
              From
            </label>
            <input
              id="date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className={`${styles.filterInput}${validationErrors.dateRange ? ` ${styles.inputError}` : ''}`}
              data-testid="date-from"
            />
          </div>

          <div className={styles.filterGroup}>
            <label htmlFor="date-to" className={styles.filterLabel}>
              To
            </label>
            <input
              id="date-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className={`${styles.filterInput}${validationErrors.dateRange ? ` ${styles.inputError}` : ''}`}
              data-testid="date-to"
            />
            {validationErrors.dateRange && (
              <span className={styles.fieldError} role="alert" data-testid="date-range-error">
                {validationErrors.dateRange}
              </span>
            )}
          </div>

          <button type="submit" className={styles.applyButton} data-testid="apply-filters">
            Apply Filters
          </button>
        </div>
      </form>

      {loading && (
        <p className={styles.muted} data-testid="entries-loading">
          Loading…
        </p>
      )}

      {fetchError && (
        <div className={styles.errorBox} role="alert" data-testid="entries-error">
          {fetchError}
        </div>
      )}

      {!loading && !fetchError && (
        <>
          {entries.length === 0 ? (
            <div className={styles.empty} data-testid="entries-empty">
              <p>No vehicle entries found. Try adjusting your filters.</p>
            </div>
          ) : (
            <>
              <div className={styles.tableWrapper} data-testid="entries-table">
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th className={styles.th}>License Plate</th>
                      <th className={styles.th}>Space</th>
                      <th className={styles.th}>Status</th>
                      <th className={styles.th}>Checked In</th>
                      <th className={styles.th}>Checked Out</th>
                      <th className={styles.th}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) => (
                      <tr key={entry.id} className={styles.tr} data-testid={`entry-row-${entry.id}`}>
                        <td className={styles.td} data-testid="entry-license-plate">
                          {entry.licensePlate}
                        </td>
                        <td className={styles.td} data-testid="entry-space-id">
                          {entry.spaceId ?? '—'}
                        </td>
                        <td className={styles.td}>
                          <span
                            className={entry.status === 'open' ? styles.statusOpen : styles.statusClosed}
                            data-testid="entry-status"
                          >
                            {entry.status === 'open' ? 'Open' : 'Closed'}
                          </span>
                        </td>
                        <td className={styles.td}>{formatDate(entry.checkedInAt)}</td>
                        <td className={styles.td}>{formatDate(entry.checkedOutAt)}</td>
                        <td className={styles.td}>
                          <Link
                            href={`/vehicle-entry-detail/${entry.id}`}
                            className={styles.actionLink}
                            data-testid={`detail-link-${entry.id}`}
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {nextCursor && (
                <div className={styles.paginationRow}>
                  <button
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className={styles.loadMoreButton}
                    data-testid="load-more"
                  >
                    {loadingMore ? 'Loading…' : 'Load More'}
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function VehicleEntriesClient() {
  return (
    <Suspense fallback={<p style={{ color: 'var(--color-text-muted)', padding: '2rem' }}>Loading…</p>}>
      <VehicleEntriesContent />
    </Suspense>
  );
}
