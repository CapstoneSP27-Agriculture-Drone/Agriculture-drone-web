/**
 * Nơi duy nhất giao diện lấy và sửa dữ liệu khu vực bay. Hiện giữ dữ liệu mẫu trong bộ nhớ: tải lại trang là về ban đầu.
 * Khi nối backend chỉ thay file này (xem README, mục "Backend còn thiếu gì cho web").
 */
import { memoryStore } from '../app/memoryStore';
import type { NoFlyZone } from './model';
import { SAMPLE_ZONES } from './sample';

export { SAMPLE_SERVICE_AREAS as SERVICE_AREAS } from './sample';

const zones = memoryStore(SAMPLE_ZONES);

export const useZones = zones.use;

/** Thêm mới, hoặc thay vùng đã có cùng id. */
export function saveZone(zone: NoFlyZone) {
  const all = zones.get();
  zones.set(all.some((z) => z.id === zone.id) ? all.map((z) => (z.id === zone.id ? zone : z)) : [...all, zone]);
}

export function deleteZone(id: string) {
  zones.set(zones.get().filter((z) => z.id !== id));
}
