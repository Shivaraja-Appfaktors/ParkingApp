'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  parkingSpaceApi,
  parkingLotApi,
  parseParkingApiError,
  type ParkingSpace,
  type ParkingLot,
  type SpaceStatus,
  type SpaceType,
} from '@/lib/parkingSpaceApi';
import styles from './page.module.css';

const STATUSES: SpaceStatus[] = ['Free', 'Occupied', 'Reserved'];
const TYPES: SpaceType[] = ['Standard', 'Compact', 'Accessible', 'Electric'];

const STATUS_CLASS: Record<SpaceStatus, string> = {
  Free: 'statusFree',
  Occupied: 'statusOccupied',
  Reserved: 'statusReserved',
};

export default function SpaceAvailabilityPage() {
  const [spaces, setSpaces] = useState<ParkingSpace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lots, setLots] = useState<ParkingLot[]>([]);

  const [statusFilter, setStatusFilter] = useState<SpaceStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState<SpaceType | ''>('');
  const [lotFilter, setLotFilter] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<'' | 'true' | 'false'>('');

  const [changingId, setChangingId] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState<SpaceStatus>('Free');
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

  const loadSpaces = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        status: (statusFilter as SpaceStatus) || undefined,
        spaceType: (typeFilter as SpaceType) || undefined,
        lotId: lotFilter || undefined,
        active: activeFilter !== '' ? activeFilter === 'true' : undefined,
      };
      const data = await parkingSpaceApi.listWithFilters(params);
      setSpaces(data);
    } catch {
      setError('Failed to load parking spaces.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, lotFilter, activeFilter]);

  useEffect(() => {
    parkingLotApi.list().then(setLots).catch(() => {});
  }, []);

  useEffect(() => {
    loadSpaces();
  }, [loadSpaces]);

  const openChange = (space: ParkingSpace) => {
    setChangingId(space.id);
    setNewStatus(space.status);
    setRowErrors((prev) => ({ ...prev, [space.id]: '' }));
  };

  const cancelChange = () => {
    setChangingId(null);
  };

  const applyChange = async (spaceId: string) => {
    setRowErrors((prev) => ({ ...prev, [spaceId]: '' }));
    try {
      await parkingSpaceApi.changeStatus(spaceId, newStatus);
      setChangingId(null);
      await loadSpaces();
    } catch (err) {
      const parsed = parseParkingApiError(err);
      let msg = 'Failed to update status.';
      if (parsed.status === 409) msg = 'Space is inactive or transition not allowed.';
      else if (parsed.status === 400) msg = 'Invalid status.';
      setRowErrors((prev) => ({ ...prev, [spaceId]: msg }));
    }
  };

  return (
    <div className={styles.page} data-testid="space-availability-page">
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Space Availability</h1>
          <p className={styles.description}>
            View real-time space status and filter by status, type, lot or active flag.
          </p>
        </div>
      </div>

      {/* Filter bar */}
      <div className={styles.filters} role="search" aria-label="Space filters" data-testid="space-filters">
        <label className={styles.filterLabel} htmlFor="filter-status">
          Status
        </label>
        <select
          id="filter-status"
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as SpaceStatus | '')}
          data-testid="filter-status"
          aria-label="Filter by status"
        >
          <option value="">All</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <label className={styles.filterLabel} htmlFor="filter-type">
          Type
        </label>
        <select
          id="filter-type"
          className={styles.filterSelect}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as SpaceType | '')}
          data-testid="filter-type"
          aria-label="Filter by type"
        >
          <option value="">All</option>
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <label className={styles.filterLabel} htmlFor="filter-lot">
          Lot
        </label>
        <select
          id="filter-lot"
          className={styles.filterSelect}
          value={lotFilter}
          onChange={(e) => setLotFilter(e.target.value)}
          data-testid="filter-lot"
          aria-label="Filter by lot"
        >
          <option value="">All</option>
          {lots.map((lot) => (
            <option key={lot.id} value={lot.id}>
              {lot.name}
            </option>
          ))}
        </select>

        <label className={styles.filterLabel} htmlFor="filter-active">
          Active
        </label>
        <select
          id="filter-active"
          className={styles.filterSelect}
          value={activeFilter}
          onChange={(e) => setActiveFilter(e.target.value as '' | 'true' | 'false')}
          data-testid="filter-active"
          aria-label="Filter by active flag"
        >
          <option value="">All</option>
          <option value="true">Active only</option>
          <option value="false">Inactive only</option>
        </select>

        <button
          className={styles.resetButton}
          onClick={() => {
            setStatusFilter('');
            setTypeFilter('');
            setLotFilter('');
            setActiveFilter('');
          }}
          data-testid="reset-filters"
        >
          Reset
        </button>
      </div>

      {/* Loading */}
      {loading && (
        <p className={styles.muted} data-testid="spaces-loading">
          Loading…
        </p>
      )}

      {/* Error */}
      {error && (
        <div className={styles.errorBox} role="alert" data-testid="spaces-error">
          <span>{error}</span>
          <button onClick={loadSpaces} className={styles.retryButton}>
            Retry
          </button>
        </div>
      )}

      {/* Empty */}
      {!loading && !error && spaces.length === 0 && (
        <div className={styles.empty} data-testid="spaces-empty">
          <p>No parking spaces match the current filters.</p>
        </div>
      )}

      {/* Table */}
      {!loading && !error && spaces.length > 0 && (
        <div className={styles.tableWrapper}>
          <table className={styles.table} data-testid="spaces-table">
            <thead>
              <tr>
                <th className={styles.th}>Space</th>
                <th className={styles.th}>Lot</th>
                <th className={styles.th}>Type</th>
                <th className={styles.th}>Location</th>
                <th className={styles.th}>Status</th>
                <th className={styles.th}>Active</th>
                <th className={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {spaces.map((space) => (
                <tr key={space.id} className={styles.tr} data-testid="space-row">
                  <td className={styles.td}>{space.spaceNumber}</td>
                  <td className={styles.td}>{space.lotName ?? space.lotId}</td>
                  <td className={styles.td}>{space.spaceType}</td>
                  <td className={styles.td}>{space.location}</td>
                  <td className={styles.td}>
                    <span
                      className={`${styles.statusBadge} ${styles[STATUS_CLASS[space.status]]}`}
                      data-testid={`status-badge-${space.id}`}
                      aria-label={`Status: ${space.status}`}
                    >
                      {space.status}
                    </span>
                  </td>
                  <td className={styles.td}>{space.active ? 'Yes' : 'No'}</td>
                  <td className={styles.td}>
                    {changingId === space.id ? (
                      <div className={styles.changeForm} data-testid={`change-form-${space.id}`}>
                        <select
                          className={styles.statusSelect}
                          value={newStatus}
                          onChange={(e) => setNewStatus(e.target.value as SpaceStatus)}
                          aria-label="New status"
                          data-testid={`new-status-select-${space.id}`}
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <button
                          className={styles.saveButton}
                          onClick={() => applyChange(space.id)}
                          data-testid={`save-status-${space.id}`}
                        >
                          Save
                        </button>
                        <button
                          className={styles.cancelButton}
                          onClick={cancelChange}
                          data-testid={`cancel-status-${space.id}`}
                        >
                          Cancel
                        </button>
                        {rowErrors[space.id] && (
                          <span
                            className={styles.rowError}
                            role="alert"
                            data-testid={`row-error-${space.id}`}
                          >
                            {rowErrors[space.id]}
                          </span>
                        )}
                      </div>
                    ) : (
                      <button
                        className={styles.changeButton}
                        onClick={() => openChange(space)}
                        data-testid={`change-status-${space.id}`}
                        aria-label={`Change status for space ${space.spaceNumber}`}
                      >
                        Change Status
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
