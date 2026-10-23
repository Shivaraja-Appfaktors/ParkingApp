'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  parkingSpaceApi,
  type ParkingSpace,
  type SpaceType,
  parseParkingApiError,
} from '@/lib/parkingSpaceApi';
import styles from './page.module.css';

const SPACE_TYPES: SpaceType[] = ['Standard', 'Compact', 'Accessible', 'Electric'];

export default function SpaceDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const router = useRouter();

  const [space, setSpace] = useState<ParkingSpace | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [spaceNumber, setSpaceNumber] = useState('');
  const [spaceType, setSpaceType] = useState<SpaceType>('Standard');
  const [location, setLocation] = useState('');
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const [actioning, setActioning] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const loadSpace = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await parkingSpaceApi.get(id);
      setSpace(data);
      setSpaceNumber(data.spaceNumber);
      setSpaceType(data.spaceType);
      setLocation(data.location);
    } catch {
      setFetchError('Failed to load space details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadSpace();
  }, [loadSpace]);

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    setUpdateError(null);
    if (!spaceNumber.trim() || !location.trim()) {
      setUpdateError('Space number and location are required.');
      return;
    }
    setUpdating(true);
    try {
      const updated = await parkingSpaceApi.update(id, {
        spaceNumber: spaceNumber.trim(),
        spaceType,
        location: location.trim(),
      });
      setSpace(updated);
      setActionSuccess('Space updated successfully.');
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err) {
      const { status, message } = parseParkingApiError(err);
      setUpdateError(
        status === 409 ? message || 'Space number already in use.' : 'Failed to update space.',
      );
    } finally {
      setUpdating(false);
    }
  }

  async function handleActivate() {
    setActionError(null);
    setActionSuccess(null);
    setActioning(true);
    try {
      await parkingSpaceApi.activate(id);
      await loadSpace();
      setActionSuccess('Space activated.');
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err) {
      const { message } = parseParkingApiError(err);
      setActionError(message || 'Failed to activate space.');
    } finally {
      setActioning(false);
    }
  }

  async function handleDeactivate() {
    setActionError(null);
    setActionSuccess(null);
    setActioning(true);
    try {
      await parkingSpaceApi.deactivate(id);
      await loadSpace();
      setActionSuccess('Space deactivated.');
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err) {
      const { status, message } = parseParkingApiError(err);
      setActionError(
        status === 409
          ? message || 'Space is occupied or reserved.'
          : 'Failed to deactivate space.',
      );
    } finally {
      setActioning(false);
    }
  }

  return (
    <div className={styles.page} data-testid="space-detail-page">
      <div className={styles.header}>
        <button
          onClick={() => router.back()}
          className={styles.backLink}
          data-testid="back-button"
        >
          ← Back
        </button>
        <h1 className={styles.title}>Space Detail</h1>
        {space && (
          <div className={styles.metaRow}>
            <span>
              Status: <strong data-testid="space-status">{space.status}</strong>
            </span>
            <span>
              Active: <strong data-testid="space-active">{space.active ? 'Yes' : 'No'}</strong>
            </span>
          </div>
        )}
      </div>

      {loading && (
        <p className={styles.muted} data-testid="space-loading">
          Loading…
        </p>
      )}

      {fetchError && (
        <div className={styles.errorBox} role="alert" data-testid="space-fetch-error">
          {fetchError}
        </div>
      )}

      {actionSuccess && (
        <div className={styles.successBanner} role="status" data-testid="action-success">
          {actionSuccess}
        </div>
      )}

      {actionError && (
        <p className={styles.error} role="alert" data-testid="action-error">
          {actionError}
        </p>
      )}

      {!loading && !fetchError && space && (
        <>
          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Edit Space</h2>
            <form
              onSubmit={handleUpdate}
              className={styles.form}
              data-testid="edit-space-form"
              noValidate
            >
              <div className={styles.field}>
                <label htmlFor="space-number" className={styles.label}>
                  Space Number
                </label>
                <input
                  id="space-number"
                  type="text"
                  value={spaceNumber}
                  onChange={(e) => setSpaceNumber(e.target.value)}
                  className={styles.input}
                  data-testid="space-number-input"
                  disabled={updating}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="space-type" className={styles.label}>
                  Space Type
                </label>
                <select
                  id="space-type"
                  value={spaceType}
                  onChange={(e) => setSpaceType(e.target.value as SpaceType)}
                  className={styles.select}
                  data-testid="space-type-select"
                  disabled={updating}
                >
                  {SPACE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.field}>
                <label htmlFor="location" className={styles.label}>
                  Location
                </label>
                <input
                  id="location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className={styles.input}
                  data-testid="location-input"
                  disabled={updating}
                />
              </div>

              {updateError && (
                <p className={styles.error} role="alert" data-testid="update-error">
                  {updateError}
                </p>
              )}

              <button
                type="submit"
                className={styles.button}
                disabled={updating}
                data-testid="update-submit"
              >
                {updating ? 'Saving…' : 'Save Changes'}
              </button>
            </form>
          </section>

          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Availability</h2>
            <div className={styles.availabilityActions} data-testid="space-actions">
              <button
                onClick={handleActivate}
                className={styles.successButton}
                disabled={actioning || space.active}
                data-testid="activate-button"
              >
                Activate
              </button>
              <button
                onClick={handleDeactivate}
                className={styles.dangerButton}
                disabled={actioning || !space.active}
                data-testid="deactivate-button"
              >
                Deactivate
              </button>
            </div>
            <p className={styles.hint}>
              {space.active
                ? 'Space is currently active. Deactivate only when status is Free.'
                : 'Space is inactive. Activate to make it available.'}
            </p>
          </section>
        </>
      )}
    </div>
  );
}
