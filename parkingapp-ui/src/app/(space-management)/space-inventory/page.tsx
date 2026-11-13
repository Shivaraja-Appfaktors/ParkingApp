'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { parkingSpaceApi, type ParkingSpace } from '@/lib/parkingSpaceApi';
import styles from './page.module.css';

const STATUS_STYLE: Record<string, string> = {
  Free: 'statusFree',
  Occupied: 'statusOccupied',
  Reserved: 'statusReserved',
};

export default function SpaceInventoryPage() {
  const [spaces, setSpaces] = useState<ParkingSpace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSpaces = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await parkingSpaceApi.list();
      setSpaces(data);
    } catch {
      setError('Failed to load parking spaces.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSpaces();
  }, [loadSpaces]);

  return (
    <div className={styles.page} data-testid="space-inventory-page">
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Space Inventory</h1>
          <p className={styles.description}>All parking spaces across your lots.</p>
        </div>
        <Link href="/new-space" className={styles.addButton} data-testid="add-space-link">
          + Add Space
        </Link>
      </div>

      {loading && (
        <p className={styles.muted} data-testid="spaces-loading">
          Loading…
        </p>
      )}

      {error && (
        <div className={styles.errorBox} role="alert" data-testid="spaces-error">
          <span>{error}</span>
          <button onClick={loadSpaces} className={styles.retryButton}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && spaces.length === 0 && (
        <div className={styles.empty} data-testid="spaces-empty">
          <p>No parking spaces found.</p>
          <Link href="/new-space" className={styles.emptyLink}>
            Add your first space →
          </Link>
        </div>
      )}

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
                <th className={styles.th}></th>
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
                      className={`${styles.statusBadge} ${styles[STATUS_STYLE[space.status] ?? 'statusFree']}`}
                      data-testid={`status-${space.id}`}
                    >
                      {space.status}
                    </span>
                  </td>
                  <td className={styles.td}>{space.active ? 'Yes' : 'No'}</td>
                  <td className={styles.td}>
                    <Link
                      href={`/space-detail/${space.id}`}
                      className={styles.detailLink}
                      data-testid={`detail-link-${space.id}`}
                    >
                      Details
                    </Link>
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
