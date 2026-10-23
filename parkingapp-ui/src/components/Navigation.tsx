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
          <li className={styles.section}>
            <span className={styles.sectionLabel}>Space Management</span>
            <ul className={styles.sectionLinks} role="list">
              <li>
                <Link href="/parking-lots" className={styles.link} data-testid="nav-parking-lots">
                  Parking Lots
                </Link>
              </li>
              <li>
                <Link href="/new-space" className={styles.link} data-testid="nav-new-space">
                  New Space
                </Link>
              </li>
              <li>
                <Link href="/space-inventory" className={styles.link} data-testid="nav-space-inventory">
                  Space Inventory
                </Link>
              </li>
              <li>
                <Link href="/space-availability" className={styles.link} data-testid="nav-space-availability">
                  Space Availability
                </Link>
              </li>
            </ul>
          </li>
          <li>
            <Link href="/parking-spaces" className={styles.link} data-testid="nav-parking-spaces">
              Parking Spaces
            </Link>
          </li>
          <li className={styles.section}>
            <span className={styles.sectionLabel}>Vehicle Entry Tracking</span>
            <ul className={styles.sectionLinks} role="list">
              <li>
                <Link href="/vehicle-check-in" className={styles.link} data-testid="nav-vehicle-check-in">
                  Vehicle Check-In
                </Link>
              </li>
              <li>
                <Link href="/vehicle-entry" className={styles.link} data-testid="nav-vehicle-entry">
                  Vehicle Entry
                </Link>
              </li>
              <li>
                <Link href="/vehicle-entries" className={styles.link} data-testid="nav-vehicle-entries">
                  Vehicle Entries
                </Link>
              </li>
            </ul>
          </li>
          <li className={styles.section}>
            <span className={styles.sectionLabel}>Parking Reservations</span>
            <ul className={styles.sectionLinks} role="list">
              <li>
                <Link href="/reservation-list" className={styles.link} data-testid="nav-reservation-list">
                  Reservations
                </Link>
              </li>
              <li>
                <Link href="/book-reservation" className={styles.link} data-testid="nav-book-reservation">
                  Book Reservation
                </Link>
              </li>
            </ul>
          </li>
        </ul>
        <AuthButtons />
      </nav>
    </header>
  );
}
