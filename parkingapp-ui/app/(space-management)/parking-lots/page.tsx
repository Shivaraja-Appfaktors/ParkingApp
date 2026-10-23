'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  parkingLotApi,
  type ParkingLot,
  parseParkingApiError,
} from '@/lib/parkingSpaceApi';
import styles from './page.module.css';

export default function ParkingLotsPage() {
  const [lots, setLots] = useState<ParkingLot[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadLots = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await parkingLotApi.list();
      setLots(data);
    } catch {
      setFetchError('Failed to load parking lots.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLots();
  }, [loadLots]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!formName.trim()) {
      setFormError('Lot name is required.');
      return;
    }
    setSubmitting(true);
    try {
      await parkingLotApi.create({ name: formName.trim() });
      setFormName('');
      await loadLots();
    } catch (err) {
      const { status, message } = parseParkingApiError(err);
      setFormError(
        status === 409
          ? message || 'Lot name already exists.'
          : 'Failed to create lot. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page} data-testid="parking-lots-page">
      <div className={styles.header}>
        <h1 className={styles.title}>Parking Lots</h1>
        <p className={styles.description}>Manage your parking lots and create new ones.</p>
      </div>

      <section className={styles.card}>
        <h2 className={styles.sectionTitle}>Create Parking Lot</h2>
        <form
          onSubmit={handleSubmit}
          className={styles.form}
          data-testid="create-lot-form"
          noValidate
        >
          <div className={styles.field}>
            <label htmlFor="lot-name" className={styles.label}>
              Lot Name
            </label>
            <input
              id="lot-name"
              type="text"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g. North Lot"
              className={styles.input}
              data-testid="lot-name-input"
              disabled={submitting}
              aria-describedby={formError ? 'lot-form-error' : undefined}
            />
          </div>
          {formError && (
            <p
              className={styles.error}
              id="lot-form-error"
              role="alert"
              data-testid="lot-form-error"
            >
              {formError}
            </p>
          )}
          <button
            type="submit"
            className={styles.button}
            disabled={submitting}
            data-testid="create-lot-submit"
          >
            {submitting ? 'Creating…' : 'Create Lot'}
          </button>
        </form>
      </section>

      <section className={styles.card}>
        <h2 className={styles.sectionTitle}>Lots</h2>
        {loading && (
          <p className={styles.muted} data-testid="lots-loading">
            Loading…
          </p>
        )}
        {fetchError && (
          <p className={styles.error} role="alert" data-testid="lots-error">
            {fetchError}
          </p>
        )}
        {!loading && !fetchError && lots.length === 0 && (
          <p className={styles.empty} data-testid="lots-empty">
            No parking lots yet. Create one above.
          </p>
        )}
        {!loading && !fetchError && lots.length > 0 && (
          <ul className={styles.list} data-testid="lots-list">
            {lots.map((lot) => (
              <li key={lot.id} className={styles.listItem} data-testid="lot-item">
                <span className={styles.lotName}>{lot.name}</span>
                <span className={styles.lotMeta} aria-label="Lot ID">
                  {lot.id}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
