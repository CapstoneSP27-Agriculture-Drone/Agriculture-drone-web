/** Giữ dữ liệu mẫu trong bộ nhớ cho các module backend chưa có API. Tải lại trang là về ban đầu. */
import { useSyncExternalStore } from 'react';

export function memoryStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const get = () => value;
  return {
    get,
    set(next: T) {
      value = next;
      listeners.forEach((notify) => notify());
    },
    use: () => useSyncExternalStore(subscribe, get),
  };
}
