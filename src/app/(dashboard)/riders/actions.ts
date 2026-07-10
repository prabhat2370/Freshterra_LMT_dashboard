"use server";


import { fetchEligibleRiders } from "@/lib/services";
import type { EligibleRider } from "@/types/dashboard";

export async function getEligibleRidersAction(storeId?: string): Promise<EligibleRider[]> {
  return fetchEligibleRiders(storeId);
}
