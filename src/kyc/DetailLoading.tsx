import { Link } from 'react-router';

import { errorText } from './model';

export type ListUrl = { pathname: string; search: string };

/** Màn hình thay cho chi tiết khi đang tải hoặc tải lỗi. */
export function DetailLoading({ loading, error, listUrl, onRetry }: {
  loading: boolean;
  error: unknown;
  listUrl: ListUrl;
  onRetry: () => void;
}) {
  return (
    <section className="panel kyc-message">
      {loading ? (
        <p role="status">Đang tải hồ sơ</p>
      ) : (
        <>
          <h1>Không mở được hồ sơ</h1>
          <p role="alert">{errorText(error)}</p>
          <div className="kyc-buttons">
            <Link to={listUrl} className="button button-main">
              Về danh sách
            </Link>
            <button type="button" className="button button-quiet" onClick={onRetry}>
              Thử lại
            </button>
          </div>
        </>
      )}
    </section>
  );
}
