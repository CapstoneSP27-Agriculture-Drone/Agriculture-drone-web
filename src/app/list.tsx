/** Các mảnh dùng chung của trang danh sách. Bộ lọc nằm trên URL nên gửi link được. */
import { Search } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';

export function useListParams() {
  const [params, setParams] = useSearchParams();
  return {
    search: params.toString(),
    text: params.get('tim') ?? '',
    /** Đọc một giá trị trên URL, bỏ qua giá trị lạ. */
    pick<T extends string>(name: string, allowed: readonly { value: T }[], fallback: T): T {
      return allowed.find((a) => a.value === params.get(name))?.value ?? fallback;
    },
    set(name: string, value: string, fallback = '') {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value === fallback) next.delete(name);
          else next.set(name, value);
          return next;
        },
        { replace: true },
      );
    },
    clear: () => setParams({}, { replace: true }),
  };
}

export function FilterPills<T extends string>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: { value: T; label: string; count: number }[];
  value: T;
  onPick: (value: T) => void;
}) {
  return (
    <div className="filters" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className="pill" aria-pressed={value === o.value} onClick={() => onPick(o.value)}>
          {o.label} <span>{o.count}</span>
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="search">
      <Search size={18} aria-hidden />
      <span className="sr-only">{label}</span>
      <input type="search" placeholder={hint} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function SelectBox<T extends string>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onPick: (value: T) => void;
}) {
  return (
    <label className="select">
      <span>{label}</span>
      <select value={value} onChange={(e) => onPick(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function NoRows({ children, onClear }: { children: string; onClear?: () => void }) {
  return (
    <div className="no-rows">
      <p>{children}</p>
      {onClear && (
        <button type="button" className="button button-quiet" onClick={onClear}>
          Bỏ hết bộ lọc
        </button>
      )}
    </div>
  );
}

/** Backend chưa có API cho module này: khi chạy thật phải nói rõ là số liệu mẫu. */
export function SampleNote({ live }: { live: boolean }): ReactNode {
  return live && <p className="sample-note">Module này còn dùng dữ liệu mẫu, chưa phải số liệu thật.</p>;
}
