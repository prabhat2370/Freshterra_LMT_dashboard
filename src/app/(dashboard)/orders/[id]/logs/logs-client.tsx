"use client";


import { useRouter } from "next/navigation";
import { Clock, CircleUser } from "lucide-react";

import { TopBar } from "@/components/dashboard/shell/TopBar";
import { StatusBadge } from "@/components/dashboard/status-badge";
import type { LogEntry } from "@/types/dashboard";

export interface LogsClientProps {
  orderId: string;
  logs: LogEntry[];
}

export function LogsClient({ orderId, logs }: LogsClientProps) {
  const router = useRouter();

  return (
    <>
      <TopBar
        variant="detail"
        className="min-h-0 h-[48px] py-0"
        title="Order Logs"
        backHref={`/orders/${encodeURIComponent(orderId)}`}
        onLogout={() => router.push("/signin?logout=1")}
      />

      <main className="min-h-0 flex-1 overflow-auto bg-grey-100 px-6 py-4">
        {logs.length === 0 ? (
          <p className="text-sm text-text-secondary">No events logged for this order yet.</p>
        ) : (
          <div className="rounded-xl bg-white p-4">
            <ol role="list" className="flex flex-col">
              {logs.map((entry) => (
                <EventLogRow key={entry.id} entry={entry} />
              ))}
            </ol>
          </div>
        )}
      </main>
    </>
  );
}

function sanitizeActor(actor: string): string {
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(actor)) {
    return "System";
  }
  try {
    const decoded = atob(actor.replace(/--$/, "==").replace(/-$/, "="));
    if (decoded.startsWith("User:"))       return "User";
    if (decoded.startsWith("Dispatcher:")) return "Dispatcher";
    if (decoded.startsWith("Rider:"))      return "Rider";
  } catch {  }
  return actor;
}

function EventLogRow({ entry }: { entry: LogEntry }) {
  const SOFT_LOG_STATUSES = ["At Risk", "Delayed"] as const;
  const emphasis = (SOFT_LOG_STATUSES as readonly string[]).includes(entry.status)
    ? ("solid" as const)
    : undefined;

  const actorLabel = sanitizeActor(entry.actor);

  return (
    <li className="flex gap-4">
      <div className="flex w-[60px] shrink-0 flex-col items-center gap-1 pl-4 pt-4">
        <span
          aria-hidden="true"
          className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-grey-100"
        >
          <span className="size-2 rounded-full bg-brand-500" />
        </span>
        <span aria-hidden="true" className="w-px flex-1 bg-grey-200" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex h-[76px] flex-col justify-center rounded-md bg-grey-100 px-3">
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 truncate text-base font-medium leading-5 text-ink">
              Order {entry.orderId}
            </p>
            <span className="flex shrink-0 items-center gap-1 text-xs text-text-grey">
              <Clock className="h-[14px] w-[14px] shrink-0" aria-hidden="true" />
              <time>{entry.timestamp}</time>
            </span>
          </div>

          <div className="mt-2 flex items-start justify-between gap-3">
            <p className="min-w-0 text-xs text-black">
              <span className="inline-flex items-center gap-1 align-middle font-normal leading-[140%] text-black">
                <CircleUser className="h-4 w-4 shrink-0 text-text-grey" aria-hidden="true" />
                {actorLabel}
              </span>
              <span className="mx-2 text-text-grey" aria-hidden="true">·</span>
              <span>
                <span className="font-normal leading-[140%] text-text-grey">Rider:</span>{" "}
                <span className="font-bold leading-4 text-black">{entry.riderName}</span>
              </span>
              {entry.reason && (
                <>
                  <span className="mx-2 text-text-grey" aria-hidden="true">·</span>
                  <span>
                    <span className="font-normal leading-[140%] text-text-grey">Reason:</span>{" "}
                    <span className="font-bold leading-4 text-black">{entry.reason}</span>
                  </span>
                </>
              )}
            </p>
            <div className="shrink-0">
              <StatusBadge status={entry.status} emphasis={emphasis} className="w-[108px]" />
            </div>
          </div>
        </div>

        <div className="h-[18px]" />
      </div>
    </li>
  );
}
