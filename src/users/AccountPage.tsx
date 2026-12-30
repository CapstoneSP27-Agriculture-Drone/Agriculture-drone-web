import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { get } from '../api/client';
import type { AccountRow, Page } from '../api/types';
import { NoRows, SearchBox, SelectBox } from '../app/list';
import { LoadState, Pager, Tag } from '../app/parts';
import { formatDate } from '../drones/model';
import { AccountDetailPanel } from './AccountDetail';
import { accountsPath, type AccountQuery, type RoleFilter, type StatusFilter } from './accounts';
import { ACCOUNT_TAG, contactOf, nameOf, ROLE_LABEL } from './model';

const PATH = '/nguoi-dung/tai-khoan';
const SEARCH_DELAY_MS = 400;

const ROLES: { value: RoleFilter; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'FARMER', label: ROLE_LABEL.FARMER },
  { value: 'PARTNER', label: ROLE_LABEL.PARTNER },
  { value: 'PILOT', label: ROLE_LABEL.PILOT },
  { value: 'ADMIN', label: ROLE_LABEL.ADMIN },
];

const STATUSES: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'ACTIVE', label: ACCOUNT_TAG.ACTIVE.label },
  { value: 'LOCKED', label: ACCOUNT_TAG.LOCKED.label },
  { value: 'PENDING', label: ACCOUNT_TAG.PENDING.label },
];

function useAccounts(query: AccountQuery, size?: number) {
  const path = accountsPath(query, size);
  return useQuery({
    queryKey: ['accounts', path],
    queryFn: () => get<Page<AccountRow>>(path),
    placeholderData: keepPreviousData,
  });
}

export function AccountPage() {
  const { accountId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();

  const role = ROLES.find((r) => r.value === params.get('vai-tro'))?.value ?? 'ALL';
  const status = STATUSES.find((s) => s.value === params.get('tinh-trang'))?.value ?? 'ALL';
  const text = params.get('tim') ?? '';
  // Chữ đang gõ giữ riêng, gõ xong mới đưa lên URL: không rơi phím và không gọi backend theo từng phím.
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === text) setDraft(null);
  const page = Math.max(0, Math.floor(Number(params.get('trang')) || 1) - 1);
  const list = useAccounts({ role, status, search: text, page });
  const total = useAccounts({ role: 'ALL', status: 'ALL', search: '', page: 0 }, 1).data?.totalElements;

  const rows = list.data?.items ?? [];
  // Màn hình rộng luôn có sẵn một tài khoản ở khung chi tiết.
  const selectedId = accountId ?? rows[0]?.id;
  const urlOf = (id: string) => ({ pathname: `${PATH}/${id}`, search: params.toString() });

  /** Đổi bộ lọc thì về trang đầu. */
  const filterBy = useCallback(
    (name: string, value: string, fallback: string) => {
      const next = new URLSearchParams(params);
      if (value === fallback) next.delete(name);
      else next.set(name, value);
      next.delete('trang');
      setParams(next, { replace: true });
    },
    [params, setParams],
  );

  useEffect(() => {
    if (draft === null) return;
    const timer = setTimeout(() => filterBy('tim', draft, ''), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft, filterBy]);

  function goToPage(to: number) {
    const next = new URLSearchParams(params);
    next.set('trang', String(to + 1));
    setParams(next, { replace: true });
  }

  return (
    <div className="drone-page" data-chosen={accountId !== undefined}>
      <title>Quản lý tài khoản | AgriDrone</title>
      <section className="panel fleet" aria-labelledby="accounts-title">
        <h1 id="accounts-title">
          <i>Quản lý</i>
          <b>{total === undefined ? 'tài khoản' : `${total} tài khoản`}</b>
        </h1>

        <div className="filters" role="group" aria-label="Lọc theo vai trò">
          {ROLES.map((r) => (
            <button
              key={r.value}
              type="button"
              className="pill"
              aria-pressed={role === r.value}
              onClick={() => filterBy('vai-tro', r.value, 'ALL')}
            >
              {r.label}
            </button>
          ))}
        </div>
        <div className="tools">
          <SearchBox
            label="Tìm tài khoản"
            hint="Tên, email hoặc số điện thoại"
            value={draft ?? text}
            onChange={setDraft}
          />
          <SelectBox
            label="Tình trạng"
            options={STATUSES}
            value={status}
            onPick={(value) => filterBy('tinh-trang', value, 'ALL')}
          />
        </div>

        {!list.data ? (
          <LoadState what="tài khoản" error={list.error} retry={() => void list.refetch()} />
        ) : rows.length === 0 ? (
          <NoRows onClear={params.size > 0 ? () => setParams({}, { replace: true }) : undefined}>
            {page > 0 ? 'Trang này không còn tài khoản nào.' : 'Không có tài khoản nào khớp.'}
          </NoRows>
        ) : (
          <>
            {list.error && <LoadState what="tài khoản" error={list.error} retry={() => void list.refetch()} />}
            <table className="list" aria-busy={list.isPlaceholderData}>
              <thead>
                <tr>
                  <th scope="col">Tài khoản</th>
                  <th scope="col">Vai trò</th>
                  <th scope="col">Tình trạng</th>
                  <th scope="col" className="cell-minor">
                    Ngày tạo
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id} data-selected={a.id === selectedId}>
                    <th scope="row">
                      <Link
                        to={urlOf(a.id)}
                        className="row-link"
                        aria-current={a.id === selectedId ? 'true' : undefined}
                      >
                        {nameOf(a)}
                      </Link>
                      <small>{contactOf(a)}</small>
                    </th>
                    <td>{ROLE_LABEL[a.role]}</td>
                    <td>
                      <Tag icon={ACCOUNT_TAG[a.status].icon} tone={ACCOUNT_TAG[a.status].tone}>
                        {ACCOUNT_TAG[a.status].label}
                      </Tag>
                    </td>
                    <td className="cell-minor">{formatDate(a.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager page={page} totalPages={list.data.totalPages} onGo={goToPage} />
          </>
        )}
      </section>

      {selectedId ? (
        <AccountDetailPanel
          key={selectedId}
          id={selectedId}
          backTo={{ pathname: PATH, search: params.toString() }}
          // Đổi xong tài khoản có thể rời khỏi bộ lọc; ghim lại trên URL để khung chi tiết không nhảy sang người khác.
          onChanged={() => void navigate(urlOf(selectedId), { replace: true })}
        />
      ) : (
        <section className="panel detail detail-missing">
          <p>Chọn một tài khoản để xem.</p>
        </section>
      )}
    </div>
  );
}
