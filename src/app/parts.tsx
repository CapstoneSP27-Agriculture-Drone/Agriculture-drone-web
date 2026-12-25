import { useQuery } from '@tanstack/react-query';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { errorText, getDocument } from '../api/client';

export type Tone = 'ok' | 'warn' | 'bad' | 'quiet';

export function Tag({ icon: Icon, tone, children }: { icon: LucideIcon; tone: Tone; children: string }) {
  return (
    <span className="state" data-tone={tone}>
      <Icon size={16} aria-hidden />
      {children}
    </span>
  );
}

/** Danh sách đang tải hoặc tải hỏng. */
export function LoadState({ what, error, retry }: { what: string; error: unknown; retry: () => void }) {
  if (!error) {
    return (
      <div className="no-rows">
        <p role="status">Đang tải {what}</p>
      </div>
    );
  }
  return (
    <div className="no-rows">
      <p role="alert">{errorText(error)}</p>
      <button type="button" className="button button-quiet" onClick={retry}>
        Thử lại
      </button>
    </div>
  );
}

export function Pager({ page, totalPages, onGo }: { page: number; totalPages: number; onGo: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="pager" aria-label="Phân trang">
      <button type="button" className="button button-quiet" disabled={page === 0} onClick={() => onGo(page - 1)}>
        Trang trước
      </button>
      <span>
        Trang {page + 1} trên {totalPages}
      </span>
      <button
        type="button"
        className="button button-quiet"
        disabled={page + 1 >= totalPages}
        onClick={() => onGo(page + 1)}
      >
        Trang sau
      </button>
    </nav>
  );
}

/** Ảnh giấy tờ riêng tư. Bấm để mở cỡ lớn. */
export function PrivateImage({ storageKey, label }: { storageKey: string | null; label: string }) {
  const { data, error } = useQuery({
    queryKey: ['document', storageKey],
    queryFn: () => getDocument(storageKey!),
    enabled: storageKey !== null,
    // Giấy tờ tùy thân: rời trang là bỏ khỏi bộ nhớ.
    gcTime: 0,
    staleTime: Infinity,
  });
  const link = useRef<HTMLAnchorElement>(null);
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!data) return;
    const url = URL.createObjectURL(data);
    if (link.current) link.current.href = url;
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [data]);

  return (
    <figure className="document">
      {!data ? (
        <p className="document-empty" role={error ? 'alert' : undefined}>
          {storageKey === null ? 'Chưa nộp' : error ? errorText(error) : 'Đang tải'}
        </p>
      ) : isViewable(data.type) ? (
        <a ref={link} target="_blank" rel="noreferrer">
          <img ref={image} alt={`${label}, bấm để mở cỡ lớn`} />
        </a>
      ) : (
        <a ref={link} download={label} className="document-empty">
          Tải ảnh về để xem
        </a>
      )}
      <figcaption>{label}</figcaption>
    </figure>
  );
}

/** Trình duyệt trên máy tính thường không mở được ảnh HEIC của iPhone. */
const isViewable = (type: string) => /^image\/(jpeg|png|webp)$/.test(type);
