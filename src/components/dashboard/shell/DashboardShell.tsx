
import { AppSidebar, type AppSidebarProps } from "./AppSidebar";
import { TopBar, type TopBarProps } from "./TopBar";
import { cn } from "@/lib/utils";

export interface DashboardShellProps {
  sidebar?: AppSidebarProps;
  topBar?: TopBarProps;
  children: React.ReactNode;
  contentClassName?: string;
  className?: string;
}

export function DashboardShell({
  sidebar,
  topBar,
  children,
  contentClassName,
  className,
}: DashboardShellProps) {
  return (
    <div
      className={cn(
        "flex h-screen w-full overflow-hidden bg-grey-100",
        className,
      )}
    >
      <AppSidebar {...sidebar} />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {topBar && <TopBar {...topBar} />}

        <main
          className={cn(
            "min-h-0 flex-1 overflow-auto bg-grey-100",
            contentClassName,
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export default DashboardShell;
