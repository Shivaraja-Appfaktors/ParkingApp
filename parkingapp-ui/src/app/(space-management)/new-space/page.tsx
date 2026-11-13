'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  parkingLotApi,
  parkingSpaceApi,
  type ParkingLot,
  type SpaceType,
  parseParkingApiError,
} from '@/lib/parkingSpaceApi';
import styles from './page.module.css';

const SPACE_TYPES: SpaceType[] = ['Standard', 'Compact', 'Accessible', 'Electric'];

export default function NewSpacePage() {
  const router = useRouter();
  const [lots, setLots] = useState<ParkingLot[]>([]);
  const [lotId, setLotId] = useState('');
  const [spaceNumber, setSpaceNumber] = useState('');
  const [spaceType, setSpaceType] = useState<SpaceType>('Standard');
  const [location, setLocation] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    parkingLotApi.list().then(setLots).catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const errors: Record<string, string> = {};
    if (!lotId) errors.lotId = 'Select a parking lot.';
    if (!spaceNumber.trim()) errors.spaceNumber = 'Space number is required.';
    if (!location.trim()) errors.location = 'Location is required.';
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      await parkingSpaceApi.create({
        lotId,
        spaceNumber: spaceNumber.trim(),
        spaceType,
        location: location.trim(),
      });
      setSuccess(true);
      setTimeout(() => router.push('/space-inventory'), 1500);
    } catch (err) {
      const { status, message } = parseParkingApiError(err);
      if (status === 409) {
        setFormError(message || 'Space number already exists in this lot.');
      } else {
        setFormError('Failed to create parking space. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className={styles.page} data-testid="new-space-page">
        <div className={styles.successBanner} role="status" data-testid="new-space-success">
          Space created successfully! Redirecting to inventory…
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page} data-testid="new-space-page">
      <div className={styles.header}>
        <h1 className={styles.title}>New Space</h1>
        <p className={styles.description}>Add a parking space to an existing lot.</p>
      </div>

      <div className={styles.card}>
        <form
          onSubmit={handleSubmit}
          className={styles.form}
          data-testid="new-space-form"
          noValidate
        >
          <div className={styles.field}>
            <label htmlFor="lot-select" className={styles.label}>
              Parking Lot
            </label>
            <select
              id="lot-select"
              value={lotId}
              onChange={(e) => setLotId(e.target.value)}
              className={styles.select}
              data-testid="lot-select"
              disabled={submitting}
              aria-describedby={fieldErrors.lotId ? 'lotId-error' : undefined}
            >
              <option value="">Select a lot…</option>
              {lots.map((lot) => (
                <option key={lot.id} value={lot.id}>
                  {lot.name}
                </option>
              ))}
            </select>
            {fieldErrors.lotId && (
              <p className={styles.fieldError} id="lotId-error">
                {fieldErrors.lotId}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="space-number" className={styles.label}>
              Space Number
            </label>
            <input
              id="space-number"
              type="text"
              value={spaceNumber}
              onChange={(e) => setSpaceNumber(e.target.value)}
              placeholder="e.g. A-01"
              className={styles.input}
              data-testid="space-number-input"
              disabled={submitting}
              aria-describedby={fieldErrors.spaceNumber ? 'spaceNumber-error' : undefined}
            />
            {fieldErrors.spaceNumber && (
              <p className={styles.fieldError} id="spaceNumber-error">
                {fieldErrors.spaceNumber}
              </p>
            )}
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
              disabled={submitting}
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
              placeholder="e.g. Level 1, Section A"
              className={styles.input}
              data-testid="location-input"
              disabled={submitting}
              aria-describedby={fieldErrors.location ? 'location-error' : undefined}
            />
            {fieldErrors.location && (
              <p className={styles.fieldError} id="location-error">
                {fieldErrors.location}
              </p>
            )}
          </div>

          {formError && (
            <p className={styles.error} role="alert" data-testid="new-space-error">
              {formError}
            </p>
          )}

          <div className={styles.actions}>
            <button
              type="submit"
              className={styles.button}
              disabled={submitting}
              data-testid="new-space-submit"
            >
              {submitting ? 'Creating…' : 'Create Space'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
