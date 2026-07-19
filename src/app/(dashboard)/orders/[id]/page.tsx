
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertCircle, ArrowRight, CheckCircle } from "lucide-react";

import { TopBar } from "@/components/dashboard/shell/TopBar";
import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { OrderActions } from "./order-actions";
import { ReturnOtp } from "./return-otp";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { fetchOrderById, fetchOrderInvoice } from "@/lib/services";
import type { Order } from "@/types/dashboard";

interface OrderDetailsPageProps {
  params: Promise<{ id: string }>;
}

export default async function OrderDetailsPage({ params }: OrderDetailsPageProps) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);
  const order = await fetchOrderById(id);
  if (!order) notFound();

  const invoice = await fetchOrderInvoice(order.shipmentId ?? order.id).catch(() => null);

  const totalQty = order.items.reduce((sum, item) => sum + item.qty, 0);

  const dnTitle = order.deliveryNote
    ? (/^dn[-\s]/i.test(order.deliveryNote) ? order.deliveryNote : `DN ${order.deliveryNote}`)
    : `DN #${(order.shipmentId ?? order.id).slice(-4).toUpperCase()}`;

  return (
    <>
      <AutoRefresh />
      <TopBar
        variant="detail"
        className="min-h-[48px] py-2"
        backHref="/dashboard"
        title={dnTitle}
        badges={
          <>
            <StatusBadge status={order.monitoringStatus} />
            {order.kind === "RETURN" && (
              <span className="inline-flex h-5 items-center justify-center rounded-[6px] border border-status-pickup/40 bg-status-pickup/10 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-status-pickup">
                Return
              </span>
            )}
            <StatusBadge status={order.status} label={order.statusLabel} />
            <span className="flex items-center">
              <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">{order.merchant}</span>
              <span className="px-2 font-[family-name:var(--font-roboto)] text-[12px] font-normal leading-[16px] tracking-[0px] text-[#5C8A94]">•</span>
              <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">Slot: {order.deliverySlot}</span>
            </span>
          </>
        }
      />

      <main className="min-h-0 flex-1 overflow-auto bg-grey-100 px-6 pt-4 pb-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_371.34px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card className="min-h-[113px] rounded-[length:var(--radius-panel)] p-4 pb-8 shadow-none">
            <h2 className="mb-3 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">
              Customer Details
            </h2>
            <dl className="flex gap-4">
              {[
                { label: "Name:", value: order.customerName },
                { label: "Number:", value: order.customerPhone },
                {
                  label: "Location:",
                  value: order.fullAddress || "—",
                  href:
                    order.deliveryLat != null && order.deliveryLng != null
                      ? `https://www.google.com/maps/search/?api=1&query=${order.deliveryLat},${order.deliveryLng}`
                      : order.fullAddress
                        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.fullAddress)}`
                        : undefined,
                },
              ].map(({ label, value, href }) => (
                <div key={label} className="min-w-0 flex-1">
                  <dt className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">{label}</dt>
                  <dd className="mt-1 break-words text-[12px] font-bold leading-[16px] tracking-[0%] text-black">
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#1658D9] underline underline-offset-2 hover:text-[#0D3D9A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        {value}
                      </a>
                    ) : (
                      value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <h2 className="mb-3 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">
              Assigned Rider
            </h2>
            {order.rider ? (
              <div className="flex gap-16">
                <div className="flex shrink-0 flex-col gap-1">
                  <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">Name:</span>
                  <span className="text-[12px] font-bold leading-[16px] tracking-[0%] text-black">{order.rider.name}</span>
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">Number:</span>
                  <span className="text-[12px] font-bold leading-[16px] tracking-[0%] text-black">{order.rider.phone}</span>
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">
                    {order.isReturn ? "Return OTP:" : "Generate OTP:"}
                  </span>
                  <ReturnOtp orderId={order.shipmentId ?? order.id} isReturn={!!order.isReturn} />
                </div>
              </div>
            ) : (
              <p className="text-sm text-text-secondary">Unassigned</p>
            )}
          </Card>

          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <h2 className="mb-3 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">
              Order Items ({order.items.length})
            </h2>
            <ul role="list">
              {order.items.map((item, i) => (
                <li
                  key={`${item.name}-${i}`}
                  className="flex h-[53px] items-center justify-between border-b border-grey-200 last:border-b-0"
                >
                  <div className="flex items-center gap-3">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-9 w-9 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <div className="h-9 w-9 shrink-0 rounded-md bg-grey-100" aria-hidden="true" />
                    )}
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[14px] font-medium leading-[16px] tracking-[0px] text-black">{item.name}</span>
                      <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">
                        Qty: {item.qty}{item.weight ? ` · ${item.weight}` : ""}
                      </span>
                    </div>
                  </div>
                  {item.price != null && (
                    <span className="shrink-0 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">
                      ₹{item.price}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-col gap-1 border-t border-grey-200 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-normal text-text-grey">Total Weight</span>
                <span className="text-[12px] font-normal text-text-grey">{order.totalWeight}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-normal text-text-grey">Total Qty</span>
                <span className="text-[12px] font-normal text-text-grey">{totalQty} items</span>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-grey-200 pb-[4.5px] pt-[16.5px]">
              <span className="text-[14px] font-bold leading-[20px] tracking-[0px] text-black">Total Amount</span>
              <span className="text-[14px] font-bold leading-[20px] tracking-[0px] text-black">
                ₹{order.orderValue.toLocaleString("en-IN")}
              </span>
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          {order.monitoringStatus === "On Time" ? (
            <div
              role="status"
              className="flex h-[74px] w-[371.34px] flex-col justify-center gap-1 overflow-hidden rounded-[length:var(--radius-panel)] border border-l-4 border-[#107C10] bg-background p-4"
            >
              <div className="flex items-center gap-3">
                <CheckCircle className="h-5 w-5 shrink-0 text-[#107C10]" aria-hidden="true" />
                <p className="truncate text-[14px] font-medium leading-[16px] tracking-[0px] text-[#107C10]">
                  Order is on track
                </p>
              </div>
              <p className="truncate text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">
                Expected delivery: {order.eta} · Current delay: +{order.delayMinutes} min
              </p>
            </div>
          ) : order.monitoringStatus === "At Risk" ? (
            <div
              role="status"
              className="flex h-[74px] w-[371.34px] flex-col justify-center gap-1 overflow-hidden rounded-[length:var(--radius-panel)] border border-l-4 border-honey bg-background p-4"
            >
              <div className="flex items-center gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 text-honey" aria-hidden="true" />
                <p className="truncate text-[14px] font-medium leading-[16px] tracking-[0px] text-honey">
                  Order is +{order.delayMinutes} min behind schedule
                </p>
              </div>
              <p className="truncate text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">
                Expected delivery: {order.eta} · Current delay: +{order.delayMinutes} min
              </p>
            </div>
          ) : (
            <div
              role="status"
              className="flex h-[74px] w-[371.34px] flex-col justify-center gap-1 overflow-hidden rounded-[length:var(--radius-panel)] border border-l-4 border-[#C50F1F] bg-background p-4"
            >
              <div className="flex items-center gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 text-[#C50F1F]" aria-hidden="true" />
                <p className="truncate text-[14px] font-medium leading-[16px] tracking-[0px] text-[#C50F1F]">
                  BREACHED - Customer promise missed
                </p>
              </div>
              <p className="truncate text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">
                +{order.delayMinutes} min late (breached)
              </p>
            </div>
          )}

          <OrderActions
            orderId={order.shipmentId ?? order.id}
            riderName={order.rider?.name ?? null}
            invoice={invoice}
            storeId={order.storeId}
            contextLabel={order.deliveryNote ?? order.id}
            status={order.status}
          />

          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <h2 className="mb-3 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">
              Order Timeline
            </h2>
            <OrderTimeline order={order} />
            <div className="mt-4">
              <Button
                asChild
                variant="outline"
                className="h-10 w-full rounded-[6px] border-brand-500 px-4 font-bold text-brand-500 hover:bg-brand-50"
              >
                <Link prefetch={false} href={`/orders/${encodeURIComponent(order.shipmentId ?? order.id)}/logs`}>
                  Detail Log
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </Card>
          </div>
        </div>
      </main>
    </>
  );
}


function OrderTimeline({ order }: { order: Order }) {
  const isReturned = order.status === "RTO" || order.status === "RTO Complete";
  const isDelivered = order.status === "Delivered";
  return (
    <ol className="relative" role="list">
      {order.timeline.map((evt, i) => {
        return (
          <li key={`${evt.event}-${i}`} className="flex gap-3 pb-4 last:pb-0">
            <span
              className="mt-1 h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: "#107C10" }}
              aria-hidden="true"
            />
            <div className="min-w-0 -mt-0.5">
              <p className="text-sm font-medium text-foreground">{evt.event}</p>
              <p className="text-xs text-text-grey">{evt.time}</p>
            </div>
          </li>
        );
      })}

      {!isDelivered && (
        <li className="flex gap-3">
          <span
            className="mt-1 h-3 w-3 shrink-0 rounded-full border-2 border-grey-200 bg-background"
            aria-hidden="true"
          />
          <div className="min-w-0 -mt-0.5">
            <p className="text-sm font-medium text-text-secondary">
              {isReturned ? "Order Returned" : "Expected Delivery"}
            </p>
            {!isReturned && <p className="text-xs text-text-grey">{order.eta}</p>}
          </div>
        </li>
      )}
    </ol>
  );
}
