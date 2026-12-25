import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { get } from '../api/client';
import type { Page, PartnerRow, VerificationStatus } from '../api/types';
import { LoadState, Pager, Tag } from '../app/parts';
import { Expiry } from '../drones/DronePage';
import { formatDate, todayInVietnam } from '../drones/model';
import { PARTNER_TAG } from './model';
import { PartnerDetail } from './PartnerDetail';

const PAGE_SIZE = 20;

const FILTERS: { value: VerificationStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ duyệt' },
  { value: 'APPROVED', label: 'Đã duyệt' },
  { value: 'REJECTED', label: 'Bị từ chối' },
];

function usePartners(status: VerificationStatus | 'ALL', page: number, size: number) {
  return useQuery({
    queryKey: ['partners', 'list', status, page, size],
    queryFn: () =>
      get<Page<PartnerRow>>(`/admin/partners?${status === 'ALL' ? '' : `status=${status}&`}page=${page}&size=${size}`),
    placeholderData: keepPreviousData,
  });
}

export function PartnerPage() {
  const { partnerId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const today = todayInVietnam();

  const filter = FILTERS.find((f) => f.value === params.get('loc'))?.value ?? 'ALL';
  const page = Math.max(0, Math.floor(Number(params.get('trang')) || 1) - 1);
  const list = usePartners(filter, page, PAGE_SIZE);
  const total = usePartners('ALL', 0, 1).data?.totalElements;
  const pending = usePartners('PENDING', 0, 1).data?.totalElements;

  const rows = list.data?.items ?? [];
  const selectedId = partnerId ?? rows[0]?.partnerId;
  const urlOf = (id: string) => ({ pathname: `/phi-cong/${id}`, search: params.toString() });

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
    <div className="drone-page" data-chosen={partnerId !== undefined}>
      <title>Quản lý phi công | AgriDrone</title>
      <section className="panel fleet" aria-labelledby="partners-title">
        <h1 id="partners-title">
          <i>Trong hệ thống có</i>
          <b>{total === undefined ? 'phi công' : `${total} phi công`}</b>
        </h1>

        <div className="filters" role="group" aria-label="Lọc theo tình trạng hồ sơ">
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
          <LoadState what="phi công" error={list.error} retry={() => void list.refetch()} />
        ) : rows.length === 0 ? (
          <div className="no-rows">
            <p>{page > 0 ? 'Trang này không còn phi công nào.' : 'Không có phi công nào ở mục này.'}</p>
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
                  <th scope="col">Phi công</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Drone đã duyệt</th>
                  <th scope="col">Hạn giấy phép</th>
                  <th scope="col" className="cell-minor">
                    Gửi hồ sơ
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.partnerId} data-selected={p.partnerId === selectedId}>
                    <th scope="row">
                      <Link
                        to={urlOf(p.partnerId)}
                        className="row-link"
                        aria-current={p.partnerId === selectedId ? 'true' : undefined}
                      >
                        {p.displayName}
                      </Link>
                      <small>{[p.contactPhone, p.province].filter(Boolean).join(', ')}</small>
                    </th>
                    <td>
                      <Tag icon={PARTNER_TAG[p.stateLabel].icon} tone={PARTNER_TAG[p.stateLabel].tone}>
                        {PARTNER_TAG[p.stateLabel].label}
                      </Tag>
                    </td>
                    <td>
                      {p.droneCount === 0 ? 'Chưa có drone' : `${p.approvedDroneCount} trên ${p.droneCount} drone`}
                    </td>
                    <td>{p.licenseExpiryDate ? <Expiry date={p.licenseExpiryDate} today={today} /> : 'Chưa nộp'}</td>
                    <td className="cell-minor">{formatDate(p.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager page={page} totalPages={list.data.totalPages} onGo={(trang) => go({ trang })} />
          </>
        )}
      </section>

      {selectedId ? (
        <PartnerDetail
          key={selectedId}
          id={selectedId}
          today={today}
          backTo={{ pathname: '/phi-cong', search: params.toString() }}
          onChanged={() => void navigate(urlOf(selectedId), { replace: true })}
        />
      ) : (
        <section className="panel detail detail-missing">
          <p>Chọn một phi công để xem.</p>
        </section>
      )}
    </div>
  );
}
