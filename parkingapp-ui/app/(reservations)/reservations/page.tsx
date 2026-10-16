import styles from './page.module.css';

export default function ReservationsPage() {
  return (
    <div className={styles.page} data-testid="reservations-page">
      <div className={styles.header}>
        <h1 className={styles.title}>Parking Reservations</h1>
        <p className={styles.description}>
          Reserve parking spaces for future time windows, and manage existing reservations.
        </p>
      </div>
      <div className={styles.placeholder}>
        <p>Reservation booking, management, and calendar will appear here.</p>
      </div>
    </div>
  );
}
