import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { get, write } from '../api/client';
import type { AccountStatus, ReviewBody, UserResponse } from '../api/types';
import { ConfirmAction, Decision } from '../app/Decision';
import { LoadState, PrivateImage, Tag } from '../app/parts';
import { formatDate } from '../drones/model';
import { ACCOUNT_TAG, KYC_TAG, kycBlockers, nameOf, realEmail, ROLE_LABEL } from './model';

interface Props {
  id: string;
  backTo: { pathname: string; search: string };
  onChanged: () => void;
}

export function UserDetail({ id, backTo, onChanged }: Props) {
  const queryClient = useQueryClient();
  const {
    data: user,
    error,
    refetch,
  } = useQuery({
    queryKey: ['user', id],
    queryFn: () => get<UserResponse>(`/admin/users/${id}`),
  });
  const [done, setDone] = useState('');

  async function change(request: Promise<UserResponse>, message: string) {
    setDone('');
    queryClient.setQueryData(['user', id], await request);
    onChanged();
    setDone(message);
    await queryClient.invalidateQueries({ queryKey: ['users'] });
  }
  const reviewKyc = (body: ReviewBody, message: string) =>
    change(write<UserResponse>('POST', `/admin/users/${id}/kyc-review`, body), message);
  const setStatus = (status: AccountStatus, message: string) =>
    change(write<UserResponse>('PATCH', `/admin/users/${id}/status`, { status }), message);

  if (!user) {
    return (
      <section className="panel detail detail-plain">
        <BackLink to={backTo} />
        <LoadState what="hồ sơ" error={error} retry={() => void refetch()} />
      </section>
    );
  }

  const name = nameOf(user);
  const kyc = KYC_TAG[user.kycStatus];
  const account = ACCOUNT_TAG[user.status];

  return (
    <section className="panel detail detail-plain" aria-labelledby="detail-title">
      <BackLink to={backTo} />
      <div className="detail-head">
        <h2 id="detail-title">{name}</h2>
        <p>{ROLE_LABEL[user.role]}</p>
        <Tag icon={account.icon} tone={account.tone}>
          {account.label}
        </Tag>
      </div>

      <section className="facts">
        <h3>Thông tin cá nhân</h3>
        <dl>
          <dt>Điện thoại</dt>
          <dd>{user.phone ?? 'Chưa có'}</dd>
          <dt>Email</dt>
          <dd>{realEmail(user) ?? 'Chưa có'}</dd>
          <dt>Tỉnh, thành</dt>
          <dd>{user.province || 'Chưa có'}</dd>
          {user.addressText && (
            <>
              <dt>Địa chỉ</dt>
              <dd>{user.addressText}</dd>
            </>
          )}
          <dt>Ngày tạo</dt>
          <dd>{formatDate(user.createdAt)}</dd>
        </dl>
        {user.role === 'PARTNER' && (
          <Link to={`/phi-cong/${user.id}`} className="button button-quiet facts-link">
            Mở hồ sơ phi công
          </Link>
        )}
      </section>

      <section className="facts">
        <h3>Xác minh danh tính</h3>
        <Tag icon={kyc.icon} tone={kyc.tone}>
          {kyc.label}
        </Tag>
        {user.kycStatus === 'REJECTED' && user.kycNote && (
          <p className="note">
            <b>Lý do từ chối: </b>
            {user.kycNote}
          </p>
        )}
        {user.kycStatus !== 'UNSUBMITTED' && (
          <>
            <dl>
              <dt>Số CCCD</dt>
              <dd>{user.kycIdNumber ?? 'Chưa có'}</dd>
            </dl>
            <div className="documents">
              <PrivateImage storageKey={user.kycFrontKey} label="Mặt trước CCCD" />
              <PrivateImage storageKey={user.kycBackKey} label="Mặt sau CCCD" />
              <PrivateImage storageKey={user.kycSelfieKey} label="Chân dung" />
            </div>
          </>
        )}
      </section>

      {user.role !== 'ADMIN' &&
        (user.status === 'LOCKED' ? (
          <ConfirmAction
            key="unlock"
            label="Mở khóa tài khoản"
            confirmLabel="Mở khóa"
            onConfirm={() => setStatus('ACTIVE', `Đã mở khóa ${name}.`)}
          >
            Mở khóa để {name} đăng nhập lại được?
          </ConfirmAction>
        ) : (
          <ConfirmAction
            key="lock"
            danger
            label="Khóa tài khoản"
            confirmLabel="Khóa"
            onConfirm={() => setStatus('LOCKED', `Đã khóa ${name}.`)}
          >
            Khóa tài khoản này? {name} sẽ không dùng được app cho tới khi được mở lại.
          </ConfirmAction>
        ))}

      {user.kycStatus === 'PENDING' && (
        <Decision
          sticky
          approveLabel="Duyệt danh tính"
          rejectLabel="Từ chối"
          blockers={kycBlockers(user)}
          onApprove={() => reviewKyc({ decision: 'APPROVED' }, `Đã duyệt danh tính ${name}.`)}
          onReject={(reason) => reviewKyc({ decision: 'REJECTED', reason }, `Đã từ chối hồ sơ của ${name}.`)}
        />
      )}
      <p className="done" role="status">
        {done}
      </p>
    </section>
  );
}

export function BackLink({
  to,
  children = 'Danh sách',
}: {
  to: { pathname: string; search: string };
  children?: string;
}) {
  return (
    <Link to={to} className="back">
      <ArrowLeft size={18} aria-hidden />
      {children}
    </Link>
  );
}
