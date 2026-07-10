
import { notFound } from "next/navigation";

import { fetchOrderById, fetchOrderLogs } from "@/lib/services";
import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { LogsClient } from "./logs-client";

interface OrderLogsPageProps {
  params: Promise<{ id: string }>;
}

export default async function OrderLogsPage({ params }: OrderLogsPageProps) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);

  const order = await fetchOrderById(id);
  if (!order) notFound();

  const shipmentId = order.shipmentId ?? id;
  const logs = await fetchOrderLogs(shipmentId);

  return (
    <>
      <AutoRefresh />
      <LogsClient orderId={shipmentId} logs={logs} />
    </>
  );
}
