import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';

import { getAll } from '../api/client';
import { LIVE } from '../api/config';
import type { UserResponse } from '../api/types';
import { FilterPills, NoRows, SearchBox, useListParams } from '../app/list';
import { LoadState, Tag } from '../app/parts';
import { CROP_LABEL, formatDate, formatNumber } from '../drones/model';
import { OrderLinks } from '../gardens/GardenDetail';
import { GardenTag } from '../gardens/GardenPage';
import { useGardens } from '../gardens/store';
import { blockedCustomerIds, nowIso } from '../orders/model';
import { useOrders } from '../orders/store';
import { contactOf, KYC_TAG, matchesProfile, missingInfo, nameOf, queryProfiles, realEmail, ROLE_LABEL, type ProfileFilter } from './model';
import { BackLink } from './UserDetail';

const FILTERS: { value: ProfileFilter; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'FARMER', label: ROLE_LABEL.FARMER },
  { value: 'PARTNER', label: ROLE_LABEL.PARTNER },
  { value: 'MISSING', label: 'Thiếu thông tin' },
];

/** Tra cứu liên hệ của mọi người dùng. Backend chưa tìm theo tên hay điện thoại nên web tải hết rồi lọc. */
export function ProfilePage() {
  const { data, error, refetch } = useQuery({ queryKey: ['users', 'all'], queryFn: () => getAll<UserResponse>('/admin/users') });
  if (data) return <Profiles users={data} />;
  return (
    <div className="drone-page">
      <title>Quản lý thông tin cá nhân | AgriDrone</title>
      <section className="panel fleet">
        <h1>Thông tin cá nhân</h1>
        <LoadState what="người dùng" error={error} retry={() => void refetch()} />
      </section>
      <section className="panel detail" />
    </div>
  );
}

function Profiles({ users }: { users: UserResponse[] }) {
  const { userId } = useParams();
  const list = useListParams();
  const filter = list.pick('loc', FILTERS, 'ALL');
  const rows = queryProfiles(users, filter, list.text);
  const [firstId] = useState(() => rows[0]?.id);
  const selected = users.find((u) => u.id === (userId ?? firstId));

  return (
    <div className="drone-page" data-chosen={userId !== undefined}>
      <title>Quản lý thông tin cá nhân | AgriDrone</title>
      <section className="panel fleet" aria-labelledby="profiles-title">
        <h1 id="profiles-title">
          <i>Thông tin cá nhân của</i>
          <b>{users.length} người dùng</b>
        </h1>
        <FilterPills
          label="Lọc người dùng"
          options={FILTERS.map((f) => ({ ...f, count: users.filter((u) => matchesProfile(u, f.value)).length }))}
          value={filter}
          onPick={(value) => list.set('loc', value, 'ALL')}
        />
        <div className="tools">
          <SearchBox label="Tìm người dùng" hint="Tên, điện thoại, email hoặc tỉnh" value={list.text} onChange={(v) => list.set('tim', v)} />
        </div>

        <p className="sr-only" role="status">
          Đang hiện {rows.length} người
        </p>
        {rows.length === 0 ? (
          <NoRows onClear={list.clear}>Không có ai khớp với bộ lọc này.</NoRows>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Người dùng</th>
                <th scope="col">Vai trò</th>
                <th scope="col">Tỉnh, thành</th>
                <th scope="col">Còn thiếu</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id} data-selected={u === selected}>
                  <th scope="row">
                    <Link
                      to={{ pathname: `/nguoi-dung/thong-tin-ca-nhan/${u.id}`, search: list.search }}
                      className="row-link"
                      aria-current={u === selected ? 'true' : undefined}
                    >
                      {nameOf(u)}
                    </Link>
                    <small>{contactOf(u)}</small>
                  </th>
                  <td>{ROLE_LABEL[u.role]}</td>
                  <td>{u.province || 'Chưa có'}</td>
                  <td>
                    {missingInfo(u).length > 0 ? (
                      <span data-tone="warn">{missingInfo(u).join(', ')}</span>
                    ) : (
                      <span className="quiet">Đủ</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {selected ? (
        <Profile key={selected.id} user={selected} backTo={{ pathname: '/nguoi-dung/thong-tin-ca-nhan', search: list.search }} />
      ) : (
        <section className="panel detail detail-missing">
          <p>Không tìm thấy người dùng này.</p>
          <Link to="/nguoi-dung/thong-tin-ca-nhan" className="button button-quiet">
            Về danh sách
          </Link>
        </section>
      )}
    </div>
  );
}

function Profile({ user, backTo }: { user: UserResponse; backTo: { pathname: string; search: string } }) {
  const gardens = useGardens().filter((g) => g.customerId === user.id);
  const allOrders = useOrders();
  const orders = allOrders.filter((o) => (user.role === 'PARTNER' ? o.assignment?.partnerId : o.customerId) === user.id);
  const blocked = !LIVE && blockedCustomerIds(allOrders, nowIso()).has(user.id);
  const kyc = KYC_TAG[user.kycStatus];

  return (
    <section className="panel detail detail-plain" aria-labelledby="detail-title">
      <BackLink to={backTo} />
      <div className="detail-head">
        <h2 id="detail-title">{nameOf(user)}</h2>
        <p>{ROLE_LABEL[user.role]}</p>
        <Tag icon={kyc.icon} tone={kyc.tone}>
          {`Danh tính: ${kyc.label.toLowerCase()}`}
        </Tag>
      </div>
      {blocked && (
        <p className="note" data-tone="bad">
          Đang bị khóa tạo hợp đồng mới vì còn hợp đồng trả trễ.
        </p>
      )}

      <section className="facts">
        <h3>Liên hệ</h3>
        <dl>
          <dt>Điện thoại</dt>
          <dd>{user.phone ? <a href={`tel:${user.phone.replaceAll(' ', '')}`} className="text-link">{user.phone}</a> : 'Chưa có'}</dd>
          <dt>Email</dt>
          <dd>{realEmail(user) ?? 'Chưa có'}</dd>
          <dt>Tỉnh, thành</dt>
          <dd>{user.province || 'Chưa có'}</dd>
          <dt>Địa chỉ</dt>
          <dd>{user.addressText || 'Chưa có'}</dd>
          <dt>Ngày tạo</dt>
          <dd>{formatDate(user.createdAt)}</dd>
        </dl>
        <Link to={`/nguoi-dung/${user.id}`} className="button button-quiet facts-link">
          Xem giấy tờ và tài khoản
        </Link>
      </section>

      {/* Vườn và hợp đồng còn là dữ liệu mẫu: chạy thật thì không gắn vào người thật. */}
      {!LIVE && user.role === 'FARMER' && (
        <section className="facts">
          <h3>Vườn</h3>
          {gardens.length === 0 ? (
            <p className="quiet">Chưa gửi vườn nào.</p>
          ) : (
            <ul className="own-drones">
              {gardens.map((g) => (
                <li key={g.id}>
                  <Link to={`/nguoi-dung/vuon/${g.id}`}>
                    <b>{g.name}</b>
                    <small>
                      {CROP_LABEL[g.cropType]}, {formatNumber(g.areaHa)} ha
                    </small>
                  </Link>
                  <GardenTag state={g.state} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {!LIVE && user.role !== 'ADMIN' && (
        <section className="facts">
          <h3>Hợp đồng</h3>
          <OrderLinks orders={orders} />
        </section>
      )}
    </section>
  );
}
