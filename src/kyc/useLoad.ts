import { useCallback, useEffect, useState } from 'react';

interface Result<T> {
  load: () => Promise<T>;
  attempt: number;
  data?: T;
  error?: unknown;
}

/**
 * Tải dữ liệu mỗi khi `load` đổi (bọc bằng useCallback) hoặc khi gọi `reload`.
 * Trong lúc tải lại, `data` vẫn là bản cũ; kết quả về trễ của lần tải trước bị bỏ qua.
 */
export function useLoad<T>(load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);

  useEffect(() => {
    let live = true;
    load().then(
      (data) => live && setResult({ load, attempt, data }),
      (error: unknown) => live && setResult({ load, attempt, error }),
    );
    return () => {
      live = false;
    };
  }, [load, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  /** Thay dữ liệu bằng bản mới lấy từ phản hồi khác, không tải lại. */
  const replace = useCallback((data: T) => setResult({ load, attempt, data }), [load, attempt]);
  const loading = result?.load !== load || result.attempt !== attempt;
  return { data: result?.data, error: loading ? undefined : result?.error, loading, attempt, reload, replace };
}
