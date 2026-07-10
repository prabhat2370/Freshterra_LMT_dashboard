
import { AppSidebar } from "@/components/dashboard/shell/AppSidebar";
import { AuthGate } from "@/components/auth/auth-gate";
import { Toaster } from "@/components/ui/sonner";
import { fetchRiderShiftCounts } from "@/lib/services";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const counts = await fetchRiderShiftCounts();
  const onlineRiders = {
    totalOnline: counts.available + counts.assigned + counts.inRoute,
    inStore: counts.available + counts.assigned,
    enRoute: counts.inRoute,
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-grey-100">
      <AuthGate />
      <AppSidebar onlineRiders={onlineRiders} />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {children}
      </div>

      <Toaster />
    </div>
  );
}
