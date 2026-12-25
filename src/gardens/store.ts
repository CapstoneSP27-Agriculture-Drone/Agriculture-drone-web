/** Nơi duy nhất giao diện lấy và sửa dữ liệu vườn. Khi nối backend chỉ thay file này. */
import { memoryStore } from '../app/memoryStore';
import { SAMPLE_GARDENS } from './sample';

const gardens = memoryStore(SAMPLE_GARDENS);

export const useGardens = gardens.use;

/** rejectReason null là duyệt. */
export async function reviewGarden(id: string, rejectReason: string | null) {
  gardens.set(
    gardens.get().map((g) => (g.id === id ? { ...g, state: rejectReason === null ? 'APPROVED' : 'REJECTED', reviewNote: rejectReason } : g)),
  );
}
