import Link from 'next/link';
import AuthButtons from './AuthButtons';
import styles from './Navigation.module.css';

export default function Navigation() {
  return (
    <header className={styles.header}>
      <nav className={styles.nav} aria-label="Main navigation">
        <Link href="/" className={styles.brand} data-testid="nav-brand">
          ParkingApp
        </Link>
        <ul className={styles.links} role="list">
          <li>
            <Link href="/parking-spaces" className={styles.link} data-testid="nav-parking-spaces">
              Parking Spaces
            </Link>
          </li>
          <li>
            <Link href="/vehicle-entry" className={styles.link} data-testid="nav-vehicle-entry">
              Vehicle Entry
            </Link>
          </li>
          <li>
            <Link href="/reservations" className={styles.link} data-testid="nav-reservations">
              Reservations
            </Link>
          </li>
        </ul>
        <AuthButtons />
      </nav>
    </header>
  );
}
