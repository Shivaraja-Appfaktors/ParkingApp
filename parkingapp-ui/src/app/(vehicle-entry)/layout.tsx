import RouteGuard from '@/components/RouteGuard';

export default function VehicleEntryLayout({ children }: { children: React.ReactNode }) {
  return <RouteGuard>{children}</RouteGuard>;
}
