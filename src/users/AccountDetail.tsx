import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type SubmitEvent } from 'react';
import { Link } from 'react-router';

import { ApiError, get, write } from '../api/client';
import type { AccountDetail, AccountStatus, Role } from '../api/types';
import { ActionError, ConfirmAction, useAction } from '../app/Decision';
import { SelectBox } from '../app/list';
import { LoadState, Tag } from '../app/parts';
import { endSession } from '../auth/session';
import { formatDate } from '../drones/model';
import { roleChangeEffects } from './accounts';
import { ACCOUNT_TAG, KYC_TAG, nameOf, realEmail, ROLE_LABEL } from './model';
import { BackLink } from './UserDetail';

interface Props {
  id: string;
  backTo: { pathname: string; search: string };
  onChanged: () => void;
}

export function AccountDetailPanel({ id, backTo, onChanged }: Props) {
  const queryClient = useQueryClient();
  const {
    data: account,
    error,
    refetch,
  } = useQuery({
    queryKey: ['account', id],
    queryFn: () => get<AccountDetail>(`/admin/accounts/${id}`),
  });
  const [done, setDone] = useState('');

  /** Các trang khác cũng hiện vai trò và tình trạng nên phải tải lại theo. */
  async function finish(message: string) {
    onChanged();
    setDone(message);
    await Promise.all(
      ['accounts', 'users', 'user', 'partners', 'partner'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
    );
  }

  async function changeRole(role: Role, reason: string, version: number) {
    setDone('');
    try {
      const next = await write<AccountDetail>('PATCH', `/admin/accounts/${id}/role`, {
        role,
        version,
        ...(reason && { reason }),
      });
      queryClient.setQueryData(['account', id], next);
      await finish(`${nameOf(next)} giờ có vai trò ${ROLE_LABEL[next.role]}.`);
    } catch (failure) {
      if (failure instanceof ApiError) {
        // Chính người đang thao tác vừa mất quyền quản lý.
        if (failure.code === 'NOT_ADMIN') await endSession(failure.message);
        // Vai trò được phép đổi có thể đã khác: lấy bản mới để chọn lại.
        else if (failure.status === 409) await refetch();
      }
      throw failure;
    }
  }

  async function setStatus(status: AccountStatus, message: string) {
    setDone('');
    await write('PATCH', `/admin/users/${id}/status`, { status });
    // API này trả dạng khác, không có version: tải lại chi tiết trước khi cho đổi tiếp.
    await refetch();
    await finish(message);
  }

  if (!account) {
    return (
      <section className="panel detail detail-plain">
        <BackLink to={backTo} />
        <LoadState what="tài khoản" error={error} retry={() => void refetch()} />
      </section>
    );
  }

  const name = nameOf(account);
  const tag = ACCOUNT_TAG[account.status];

  return (
    <section className="panel detail detail-plain" aria-labelledby="detail-title">
      <BackLink to={backTo} />
      <div className="detail-head">
        <h2 id="detail-title">{name}</h2>
        <p>{ROLE_LABEL[account.role]}</p>
        <Tag icon={tag.icon} tone={tag.tone}>
          {tag.label}
        </Tag>
      </div>

      <section className="facts">
        <h3>Thông tin tài khoản</h3>
        <dl>
          <dt>Email</dt>
          <dd className="wrap-any">{realEmail(account) ?? 'Chưa có'}</dd>
          <dt>Điện thoại</dt>
          <dd>{account.phone ?? 'Chưa có'}</dd>
          <dt>Tỉnh, thành</dt>
          <dd>{account.province || 'Chưa có'}</dd>
          {account.addressText && (
            <>
              <dt>Địa chỉ</dt>
              <dd>{account.addressText}</dd>
            </>
          )}
          <dt>Danh tính</dt>
          <dd>{KYC_TAG[account.kycStatus].label}</dd>
          <dt>Ngày tạo</dt>
          <dd>{formatDate(account.createdAt)}</dd>
          <dt>Sửa gần nhất</dt>
          <dd>{formatDate(account.updatedAt)}</dd>
        </dl>
        <Link to={`/nguoi-dung/${account.id}`} className="button button-quiet facts-link">
          Mở hồ sơ người dùng
        </Link>
      </section>

      <section className="facts">
        <h3>Vai trò</h3>
        {account.assignableRoles.length > 0 ? (
          <RoleForm account={account} onSubmit={changeRole} />
        ) : (
          <p className="note">
            {account.status === 'ACTIVE'
              ? 'Bạn không tự đổi được vai trò của chính mình.'
              : 'Tài khoản phải đang dùng thì mới đổi được vai trò.'}
          </p>
        )}
      </section>

      <section className="facts">
        <h3>Khóa tài khoản</h3>
        {account.role === 'ADMIN' ? (
          <p className="note">Không khóa được tài khoản quản lý. Đổi sang vai trò khác trước rồi mới khóa.</p>
        ) : account.status === 'LOCKED' ? (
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
        )}
      </section>
      <p className="done" role="status">
        {done}
      </p>
    </section>
  );
}

/** Chọn vai trò, đọc hệ quả, rồi mới xác nhận. */
function RoleForm({
  account,
  onSubmit,
}: {
  account: AccountDetail;
  onSubmit: (role: Role, reason: string, version: number) => Promise<void>;
}) {
  const [picked, setPicked] = useState<Role | ''>('');
  const [reason, setReason] = useState('');
  const { busy, error, run } = useAction();
  const id = useId();
  // Tải lại xong mà vai trò đã chọn không còn được phép thì coi như chưa chọn.
  const role = account.assignableRoles.find((r) => r === picked);

  function reset() {
    setPicked('');
    setReason('');
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!role) return;
    await run(() => onSubmit(role, reason.trim(), account.version));
    // Hỏng cũng bỏ chọn, để quản lý xem lại tài khoản rồi mới xác nhận lần nữa.
    reset();
  }

  return (
    <form className="decision" aria-busy={busy} onSubmit={(e) => void submit(e)}>
      <SelectBox<Role | ''>
        label="Đổi thành"
        options={[
          { value: '', label: 'Chọn vai trò' },
          ...account.assignableRoles.map((r) => ({ value: r, label: ROLE_LABEL[r] })),
        ]}
        value={role ?? ''}
        onPick={setPicked}
      />
      {role && (
        <>
          <ul data-tone="warn">
            {roleChangeEffects(account, role).map((effect) => (
              <li key={effect}>{effect}</li>
            ))}
          </ul>
          <label htmlFor={id}>Lý do (không bắt buộc)</label>
          <textarea id={id} rows={2} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
        </>
      )}
      <ActionError text={error} />
      {role && (
        <div className="decision-buttons">
          <button type="submit" className="button button-main" disabled={busy}>
            {busy ? 'Đang lưu' : `Đổi thành ${ROLE_LABEL[role]}`}
          </button>
          <button type="button" className="button button-quiet" disabled={busy} onClick={reset}>
            Hủy
          </button>
        </div>
      )}
    </form>
  );
}
