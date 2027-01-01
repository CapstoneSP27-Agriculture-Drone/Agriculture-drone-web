/**
 * Nơi duy nhất giao diện lấy và sửa bảng giá, quy định.
 * Kết nối Backend /api/v1/admin/settings khi LIVE = true; giữ trong bộ nhớ khi !LIVE.
 */
import { useEffect } from 'react';

import { get, write } from '../api/client';
import { LIVE } from '../api/config';
import { memoryStore } from '../app/memoryStore';
import { draftOf, INITIAL_SETTINGS, settingsFrom, type Settings, type SettingsDraft } from './model';

const settings = memoryStore<Settings>(INITIAL_SETTINGS);
/** Để ngoài trang cấu hình: sang trang khác rồi quay lại vẫn còn phần đang sửa. */
const draft = memoryStore<SettingsDraft | null>(null);
let loadingPromise: Promise<void> | null = null;

function mergeFromBackend(raw: Record<string, string>, current: Settings): Settings {
  const num = (key: string, fallback: number) => {
    const v = Number(raw[key]);
    return Number.isFinite(v) && v >= 0 ? v : fallback;
  };
  return {
    crops: current.crops.map((c) => ({
      ...c,
      pricePerHa: num(`FLY_PRICE_${c.cropType}`, c.pricePerHa),
    })),
    params: {
      ...current.params,
      freeKm: num('FREE_KM', current.params.freeKm),
      pricePerKm: num('TRAVEL_FEE_PER_KM', current.params.pricePerKm),
      terrainSurchargeRate: num('TERRAIN_SURCHARGE_RATE', current.params.terrainSurchargeRate),
      minOrderFee: num('MIN_ORDER_FEE', current.params.minOrderFee),
      pricePerFlightKm: num('PRICE_PER_FLIGHT_KM', current.params.pricePerFlightKm),
      depositRate: num('DEPOSIT_RATE', current.params.depositRate),
      commissionRate: num('COMMISSION_RATE', current.params.commissionRate),
      quoteHoldMinutes: num('QUOTE_HOLD_MINUTES', current.params.quoteHoldMinutes),
      freeCancelHours: num('FREE_CANCEL_HOURS', current.params.freeCancelHours),
      lateCancelForfeitRate: num('LATE_CANCEL_FORFEIT_RATE', current.params.lateCancelForfeitRate),
      finalPaymentDueDays: num('FINAL_PAYMENT_DUE_DAYS', current.params.finalPaymentDueDays),
    },
  };
}

function toBackendPayload(s: Settings): Record<string, string> {
  const payload: Record<string, string> = {
    FREE_KM: String(s.params.freeKm),
    TRAVEL_FEE_PER_KM: String(s.params.pricePerKm),
    TERRAIN_SURCHARGE_RATE: String(s.params.terrainSurchargeRate),
    MIN_ORDER_FEE: String(s.params.minOrderFee),
    PRICE_PER_FLIGHT_KM: String(s.params.pricePerFlightKm),
    DEPOSIT_RATE: String(s.params.depositRate),
    COMMISSION_RATE: String(s.params.commissionRate),
    QUOTE_HOLD_MINUTES: String(s.params.quoteHoldMinutes),
    FREE_CANCEL_HOURS: String(s.params.freeCancelHours),
    LATE_CANCEL_FORFEIT_RATE: String(s.params.lateCancelForfeitRate),
    FINAL_PAYMENT_DUE_DAYS: String(s.params.finalPaymentDueDays),
  };
  for (const c of s.crops) {
    payload[`FLY_PRICE_${c.cropType}`] = String(c.pricePerHa);
  }
  return payload;
}

export async function refreshSettings(): Promise<void> {
  if (!LIVE) return;
  if (loadingPromise) return loadingPromise;
  loadingPromise = (async () => {
    try {
      const raw = await get<Record<string, string>>('/admin/settings');
      settings.set(mergeFromBackend(raw, settings.get()));
    } finally {
      loadingPromise = null;
    }
  })();
  return loadingPromise;
}

export function useSettings(): Settings {
  const current = settings.use();
  useEffect(() => {
    if (LIVE) {
      void refreshSettings();
    }
  }, []);
  return current;
}

export const useSettingsDraft = draft.use;
export const editSettings = draft.set;

export async function saveSettings(finished: SettingsDraft) {
  const next = settingsFrom(finished, settings.get());
  if (LIVE) {
    await write('PATCH', '/admin/settings', toBackendPayload(next));
  }
  settings.set(next);
  draft.set(null);
}

export const emptyDraft = () => draftOf(settings.get());
