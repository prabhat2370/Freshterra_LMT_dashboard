"use server";


import {
  saveDispatchSettings,
  reassignOrderRider,
  submitAttendance,
  setAutoAssignEnabled,
  assignRiderToStore,
  generateReturnOtp,
  exportOrdersCsv,
  exportRidersCsv,
  exportRiderShipmentsCsv,
  exportRiderAttendanceCsv,
} from "@/lib/services";
import { ApiError } from "@/lib/api/client";
import type {
  ActionResult,
  DispatchSettings,
  AttendanceDraft,
  OrderFilters,
  RiderRosterFilters,
} from "@/types/dashboard";

async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof ApiError) {
      return { ok: false, code: e.code, status: e.status, message: e.message };
    }
    return {
      ok: false,
      code: "UNKNOWN",
      status: 0,
      message: e instanceof Error ? e.message : "Something went wrong. Please try again.",
    };
  }
}

export async function saveDispatchSettingsAction(settings: DispatchSettings, storeId?: string): Promise<ActionResult> {
  return run(async () => { await saveDispatchSettings(settings, storeId); });
}

export async function reassignOrderRiderAction(orderId: string, riderId: string): Promise<ActionResult> {
  return run(async () => { await reassignOrderRider(orderId, riderId); });
}

export async function submitAttendanceAction(draft: AttendanceDraft): Promise<ActionResult> {
  return run(async () => { await submitAttendance(draft); });
}

export async function setAutoAssignEnabledAction(enabled: boolean, storeId?: string): Promise<ActionResult> {
  return run(async () => { await setAutoAssignEnabled(enabled, storeId); });
}

export async function assignRiderToStoreAction(riderId: string, storeId: string): Promise<ActionResult> {
  return run(async () => { await assignRiderToStore(riderId, storeId); });
}

export async function generateReturnOtpAction(orderId: string): Promise<ActionResult<string>> {
  return run(() => generateReturnOtp(orderId));
}

export async function exportOrdersCsvAction(filters: OrderFilters): Promise<ActionResult<string>> {
  return run(async () => (await exportOrdersCsv(filters)).text());
}

export async function exportRidersCsvAction(filters: RiderRosterFilters): Promise<ActionResult<string>> {
  return run(async () => (await exportRidersCsv(filters)).text());
}

export async function exportRiderShipmentsCsvAction(riderId: string): Promise<ActionResult<string>> {
  return run(async () => (await exportRiderShipmentsCsv(riderId)).text());
}

export async function exportRiderAttendanceCsvAction(riderId: string): Promise<ActionResult<string>> {
  return run(async () => (await exportRiderAttendanceCsv(riderId)).text());
}
