/**
 * Rider management page (spec §5.4).
 *
 * Server-component entry that renders its own TopBar (variant="page") + the
 * client view. Per Dev A's contract the (dashboard)/layout provides only the
 * sidebar + main slot and mounts <Toaster /> — this page renders its own TopBar
 * and screen body. All interactivity (filters, pagination, drawers) lives in the
 * "use client" RidersClient.
 */

import { RidersClient } from "./riders-client";

export default function RidersPage() {
  return <RidersClient />;
}
