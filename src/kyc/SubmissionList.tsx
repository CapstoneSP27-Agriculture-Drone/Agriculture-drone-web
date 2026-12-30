import { CircleCheck, CircleDashed, CircleX, Clock3, Search, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';

import type { KycFilter, KycListParams, KycStatus, PageResponse } from './api';
import { errorText, FILTERS, KYC_PATH, PAGE_SIZE, PARTNER_PATH, STATUS_LABEL } from './model';
import { useLoad } from './useLoad';

const SEARCH_DELAY_MS = 400;
const STATUS_ICON = { UNSUBMITTED: CircleDashed, RETRY_REQUIRED: RotateCcw, PENDING: Clock3, APPROVED: CircleCheck, REJECTED: CircleX };

export function StatusTag({ status }: { status: KycStatus }) {
  const Icon = STATUS_ICON[status];
  return (
    <span className="state" data-state={status}>
      <Icon size={16} aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Phần trạng thái danh sách do KycPage giữ, giống nhau ở cả hai tab. */
export interface ListState {
  filter: KycFilter;
  page: number;
  search: string;
  onShow: (filter: KycFilter, page: number) => void;
  onSearch: (text: string) => void;
}

interface SubmissionListProps<T> extends ListState {
  title: string;
  placeholder: string;
  columns: string[];
  /** Hàm cố định, khai ngoài component, để không tải lại mỗi lần vẽ. */
  fetchPage: (params: KycListParams) => Promise<PageResponse<T>>;
  renderRow: (row: T) => ReactNode;
}

/** Khung danh sách: tab, lọc, tìm, phân trang và các trạng thái tải, lỗi, trống. */
export function SubmissionList<T>(props: SubmissionListProps<T>) {
  const { filter, page, search, onShow, onSearch, title, placeholder, columns, fetchPage, renderRow } = props;
  // Kết quả của lần duyệt vừa rồi, đi theo lần chuyển trang.
  const message = useLocation().state as { done?: string; problem?: string } | null;

  const [text, setText] = useState(search);
  useEffect(() => {
    if (text.trim() === search) return;
    const timer = setTimeout(() => onSearch(text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, search, onSearch]);

  const load = useCallback(
    () => fetchPage({ status: filter, search, page, size: PAGE_SIZE }),
    [fetchPage, filter, search, page],
  );
  const { data, error, loading, reload } = useLoad(load);

  // Vừa xử lý hồ sơ cuối cùng của trang cuối thì trang đó không còn, lùi về trang còn dữ liệu.
  const lastPage = Math.max((data?.totalPages ?? 1) - 1, 0);
  const pastEnd = !loading && data !== undefined && page > lastPage;
  useEffect(() => {
    if (pastEnd) onShow(filter, lastPage);
  }, [pastEnd, filter, lastPage, onShow]);

  const statusText = STATUS_LABEL[filter].toLowerCase();

  return (
    <section className="panel kyc-list" aria-labelledby="kyc-title">
      <div className="kyc-top">
        <h1 id="kyc-title">
          <i>{title}</i>
          <b>{data && !loading ? `${data.totalElements} ${statusText}` : statusText}</b>
        </h1>
      </div>

      <nav className="kyc-tabs" aria-label="Loại hồ sơ">
        {[
          { to: KYC_PATH, label: 'Hồ sơ KYC' },
          { to: PARTNER_PATH, label: 'Hồ sơ đối tác' },
        ].map((tab) => (
          <Link key={tab.to} to={tab.to} aria-current={tab.label === title ? 'page' : undefined}>
            {tab.label}
          </Link>
        ))}
      </nav>

      <p className="done" role="status">
        {message?.done}
      </p>
      {message?.problem && (
        <p className="note" role="alert" data-tone="bad">
          {message.problem}
        </p>
      )}

      <div className="filters" role="group" aria-label="Lọc theo trạng thái">
        {FILTERS.map((f) => (
          <button key={f} type="button" className="pill" aria-pressed={filter === f} onClick={() => onShow(f, 0)}>
            {STATUS_LABEL[f]}
          </button>
        ))}
      </div>
      <div className="tools">
        <label className="search">
          <Search size={18} aria-hidden />
          <span className="sr-only">Tìm hồ sơ {statusText}</span>
          <input
            type="search"
            placeholder={placeholder}
            maxLength={100}
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
      </div>

      {error !== undefined ? (
        <div className="no-rows">
          <p role="alert">{errorText(error)}</p>
          <button type="button" className="button button-quiet" onClick={reload}>
            Thử lại
          </button>
        </div>
      ) : !data || pastEnd ? (
        <p className="no-rows" role="status">
          Đang tải hồ sơ
        </p>
      ) : data.items.length === 0 ? (
        <p className="no-rows" role="status">
          {loading ? 'Đang tải hồ sơ' : 'Không có hồ sơ phù hợp'}
        </p>
      ) : (
        <>
          <table aria-busy={loading}>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>{data.items.map(renderRow)}</tbody>
          </table>
          {data.totalPages > 1 && (
            <nav className="kyc-pages" aria-label="Phân trang">
              <button
                type="button"
                className="button button-quiet"
                disabled={loading || page === 0}
                onClick={() => onShow(filter, page - 1)}
              >
                Trang trước
              </button>
              <span role="status">
                Trang {page + 1} trên {data.totalPages}
              </span>
              <button
                type="button"
                className="button button-quiet"
                disabled={loading || page >= lastPage}
                onClick={() => onShow(filter, page + 1)}
              >
                Trang sau
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
