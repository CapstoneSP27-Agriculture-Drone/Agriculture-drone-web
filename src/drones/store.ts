/**
 * Nơi duy nhất giao diện lấy và sửa dữ liệu drone. Hiện giữ dữ liệu mẫu trong bộ nhớ: tải lại trang là về ban đầu.
 * Khi nối backend chỉ thay file này (xem README, mục "Nối API").
 */
import { useSyncExternalStore } from 'react';

import type { Drone } from './model';
import { SAMPLE_DRONES } from './sample';

let drones = SAMPLE_DRONES;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDrones(): Drone[] {
  return useSyncExternalStore(subscribe, () => drones);
}

export function updateDrone(id: string, change: (drone: Drone) => Drone) {
  drones = drones.map((d) => (d.id === id ? change(d) : d));
  listeners.forEach((notify) => notify());
}
