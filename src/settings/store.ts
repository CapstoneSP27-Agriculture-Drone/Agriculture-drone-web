/**
 * Nơi duy nhất giao diện lấy và sửa bảng giá, quy định. Hiện giữ trong bộ nhớ.
 * Khi nối backend chỉ thay file này (xem README, mục "Backend còn thiếu gì cho web").
 */
import { memoryStore } from '../app/memoryStore';
import { draftOf, INITIAL_SETTINGS, settingsFrom, type SettingsDraft } from './model';

const settings = memoryStore(INITIAL_SETTINGS);
/** Để ngoài trang cấu hình: sang trang khác rồi quay lại vẫn còn phần đang sửa. */
const draft = memoryStore<SettingsDraft | null>(null);

export const useSettings = settings.use;
export const useSettingsDraft = draft.use;
export const editSettings = draft.set;

export async function saveSettings(finished: SettingsDraft) {
  settings.set(settingsFrom(finished, settings.get()));
  draft.set(null);
}

export const emptyDraft = () => draftOf(settings.get());
