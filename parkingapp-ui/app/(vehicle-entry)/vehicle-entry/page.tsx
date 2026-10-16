import styles from './page.module.css';

export default function VehicleEntryPage() {
  return (
    <div className={styles.page} data-testid="vehicle-entry-page">
      <div className={styles.header}>
        <h1 className={styles.title}>Vehicle Entry Tracking</h1>
        <p className={styles.description}>
          Record vehicle entries and exits, and track which space each vehicle occupies.
        </p>
      </div>
      <div className={styles.placeholder}>
        <p>Vehicle check-in, check-out, and entry history will appear here.</p>
      </div>
    </div>
  );
}
