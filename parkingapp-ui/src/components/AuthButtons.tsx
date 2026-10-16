'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import styles from './AuthButtons.module.css';

export default function AuthButtons() {
  const { isAuthenticated, user, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  if (isAuthenticated) {
    return (
      <div className={styles.container}>
        {user?.email && <span className={styles.email}>{user.email}</span>}
        <button onClick={handleLogout} className={styles.button} data-testid="logout-button">
          Logout
        </button>
      </div>
    );
  }

  return (
    <Link href="/login" className={styles.loginLink} data-testid="login-link">
      Login
    </Link>
  );
}
