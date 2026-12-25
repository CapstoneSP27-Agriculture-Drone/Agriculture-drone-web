/**
 * Nơi duy nhất giao diện lấy và sửa dữ liệu khu vực bay. Hiện giữ dữ liệu mẫu trong bộ nhớ: tải lại trang là về ban đầu.
 * Khi nối backend chỉ thay file này (xem README, mục "Backend còn thiếu gì cho web").
 */
import { useSyncExternalStore } from 'react';

import type { NoFlyZone } from './model';
import { SAMPLE_ZONES } from './sample';

export { SAMPLE_GARDENS as GARDENS, SAMPLE_ORDERS as ORDERS, SAMPLE_SERVICE_AREAS as SERVICE_AREAS } from './sample';

let zones = SAMPLE_ZONES;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function set(next: NoFlyZone[]) {
  zones = next;
  listeners.forEach((notify) => notify());
}

export function useZones(): NoFlyZone[] {
  return useSyncExternalStore(subscribe, () => zones);
}

/** Thêm mới, hoặc thay vùng đã có cùng id. */
export function saveZone(zone: NoFlyZone) {
  set(zones.some((z) => z.id === zone.id) ? zones.map((z) => (z.id === zone.id ? zone : z)) : [...zones, zone]);
}

export function deleteZone(id: string) {
  set(zones.filter((z) => z.id !== id));
}
