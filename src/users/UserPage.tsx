import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { get } from '../api/client';
import type { KycStatus, Page, UserResponse } from '../api/types';
import { LoadState, Pager, Tag } from '../app/parts';
import { formatDate } from '../drones/model';
import { ACCOUNT_TAG, contactOf, KYC_TAG, nameOf, ROLE_LABEL } from './model';
import { UserDetail } from './UserDetail';

const PAGE_SIZE = 20;

const FILTERS: { value: KycStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ duyệt danh tính' },
  { value: 'APPROVED', label: KYC_TAG.APPROVED.label },
  { value: 'REJECTED', label: KYC_TAG.REJECTED.label },
  { value: 'UNSUBMITTED', label: KYC_TAG.UNSUBMITTED.label },
];

function useUsers(kyc: KycStatus | 'ALL', page: number, size: number) {
  const path = kyc === 'ALL' ? '/admin/users?' : `/admin/kyc?status=${kyc}&`;
  return useQuery({
    queryKey: ['users', kyc, page, size],
    queryFn: () => get<Page<UserResponse>>(`${path}page=${page}&size=${size}`),
    placeholderData: keepPreviousData,
  });
}

export function UserPage() {
  const { userId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();

  const filter = FILTERS.find((f) => f.value === params.get('loc'))?.value ?? 'ALL';
  const page = Math.max(0, Math.floor(Number(params.get('trang')) || 1) - 1);
  const list = useUsers(filter, page, PAGE_SIZE);
  const total = useUsers('ALL', 0, 1).data?.totalElements;
  const pending = useUsers('PENDING', 0, 1).data?.totalElements;

  const rows = list.data?.items ?? [];
  // Màn hình rộng luôn có sẵn một người ở khung chi tiết.
  const selectedId = userId ?? rows[0]?.id;
  const urlOf = (id: string) => ({ pathname: `/nguoi-dung/${id}`, search: params.toString() });

  function go(changes: { loc?: string; trang?: number }) {
    const next = new URLSearchParams(params);
    if (changes.loc !== undefined) {
      if (changes.loc === 'ALL') next.delete('loc');
      else next.set('loc', changes.loc);
      next.delete('trang');
    }
    if (changes.trang !== undefined) next.set('trang', String(changes.trang + 1));
    setParams(next, { replace: true });
  }

  return (
    <div className="drone-page" data-chosen={userId !== undefined}>
      <title>Quản lý người dùng | AgriDrone</title>
      <section className="panel fleet" aria-labelledby="users-title">
        <h1 id="users-title">
          <i>Trong hệ thống có</i>
          <b>{total === undefined ? 'người dùng' : `${total} người dùng`}</b>
        </h1>

        <div className="filters" role="group" aria-label="Lọc theo tình trạng xác minh danh tính">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className="pill"
              aria-pressed={filter === f.value}
              onClick={() => go({ loc: f.value })}
            >
              {f.label} {f.value === 'PENDING' && pending !== undefined && <span>{pending}</span>}
            </button>
          ))}
        </div>

        {!list.data ? (
          <LoadState what="người dùng" error={list.error} retry={() => void list.refetch()} />
        ) : rows.length === 0 ? (
          <div className="no-rows">
            <p>{page > 0 ? 'Trang này không còn ai.' : 'Không có người dùng nào ở mục này.'}</p>
            {(page > 0 || filter !== 'ALL') && (
              <button type="button" className="button button-quiet" onClick={() => setParams({}, { replace: true })}>
                Xem tất cả
              </button>
            )}
          </div>
        ) : (
          <>
            <table className="list" aria-busy={list.isPlaceholderData}>
              <thead>
                <tr>
                  <th scope="col">Người dùng</th>
                  <th scope="col">Danh tính</th>
                  <th scope="col">Vai trò</th>
                  <th scope="col">Tài khoản</th>
                  <th scope="col" className="cell-minor">
                    Ngày tạo
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id} data-selected={u.id === selectedId}>
                    <th scope="row">
                      <Link
                        to={urlOf(u.id)}
                        className="row-link"
                        aria-current={u.id === selectedId ? 'true' : undefined}
                      >
                        {nameOf(u)}
                      </Link>
                      <small>{contactOf(u)}</small>
                    </th>
                    <td>
                      <Tag icon={KYC_TAG[u.kycStatus].icon} tone={KYC_TAG[u.kycStatus].tone}>
                        {KYC_TAG[u.kycStatus].label}
                      </Tag>
                    </td>
                    <td>{ROLE_LABEL[u.role]}</td>
                    <td>
                      <Tag icon={ACCOUNT_TAG[u.status].icon} tone={ACCOUNT_TAG[u.status].tone}>
                        {ACCOUNT_TAG[u.status].label}
                      </Tag>
                    </td>
                    <td className="cell-minor">{formatDate(u.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager page={page} totalPages={list.data.totalPages} onGo={(trang) => go({ trang })} />
          </>
        )}
      </section>

      {selectedId ? (
        <UserDetail
          key={selectedId}
          id={selectedId}
          backTo={{ pathname: '/nguoi-dung', search: params.toString() }}
          // Duyệt xong người này rời khỏi bộ lọc; ghim lại trên URL để khung chi tiết không nhảy sang người khác.
          onChanged={() => void navigate(urlOf(selectedId), { replace: true })}
        />
      ) : (
        <section className="panel detail detail-missing">
          <p>Chọn một người dùng để xem.</p>
        </section>
      )}
    </div>
  );
}
