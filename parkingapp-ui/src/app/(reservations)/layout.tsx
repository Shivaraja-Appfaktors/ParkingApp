import RouteGuard from '@/components/RouteGuard';

export default function ReservationsLayout({ children }: { children: React.ReactNode }) {
  return <RouteGuard>{children}</RouteGuard>;
}
