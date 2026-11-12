import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/contexts/AuthContext';
import Navigation from '@/components/Navigation';

export const metadata: Metadata = {
  title: 'ParkingApp',
  description: 'Parking space management, vehicle entry tracking, and reservations',
  icons: { icon: '/favicon.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <Navigation />
          <main style={{ maxWidth: 1280, margin: '0 auto', padding: '24px 24px' }}>
            {children}
          </main>
        </AuthProvider>
      </body>
    </html>
  );
}
