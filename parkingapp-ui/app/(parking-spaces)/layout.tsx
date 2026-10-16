import RouteGuard from '@/components/RouteGuard';

export default function ParkingSpacesLayout({ children }: { children: React.ReactNode }) {
  return <RouteGuard>{children}</RouteGuard>;
}
