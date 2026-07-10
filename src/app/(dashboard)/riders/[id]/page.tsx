
import { notFound, redirect } from "next/navigation";
import { Star } from "lucide-react";

import { TopBar } from "@/components/dashboard/shell/TopBar";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { fetchRiderDetail, fetchStoreList } from "@/lib/services";
import { ApiError } from "@/lib/api/client";
import { PortView } from "./port-view";

async function fetchRiderDetailOrNull(id: string) {
  if (!id.trim()) return null;
  try {
    return await fetchRiderDetail(id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

interface RiderDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function RiderDetailPage({ params }: RiderDetailPageProps) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);
  const [rider, stores] = await Promise.all([
    fetchRiderDetailOrNull(id),
    fetchStoreList().catch(() => []),
  ]);
  if (!rider) notFound();

  return (
    <>
      <TopBar
        variant="detail"
        className="min-h-[48px] py-2"
        backHref="/riders"
        title={rider.name}
        leading={
          <Avatar className="h-12 w-12 bg-honey">
            <AvatarFallback className="bg-honey text-sm font-bold text-white">
              {rider.initials}
            </AvatarFallback>
          </Avatar>
        }
        badges={
          <>
            <StatusBadge status={rider.status} />
            {rider.kycStatus && <StatusBadge status={rider.kycStatus} />}
            <span className="ml-1 inline-flex items-center gap-2 truncate text-xs font-normal leading-[140%] text-text-grey">
              {rider.id}
              <span aria-hidden className="font-[family-name:var(--font-roboto)] text-xs font-normal leading-4 text-[#5C8A94]">·</span>
              <Star
                className="h-[13px] w-[13px] fill-[#D8D8D8] text-[#D8D8D8]"
                aria-hidden="true"
              />
              <span className="text-black">{rider.rating.toFixed(1)}</span>
            </span>
          </>
        }
        onLogout={async () => {
          "use server";
          redirect("/signin?logout=1");
        }}
      />

      <PortView rider={rider} stores={stores} />
    </>
  );
}
