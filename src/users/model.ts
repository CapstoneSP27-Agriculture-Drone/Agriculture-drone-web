import { CircleCheck, CircleDashed, CircleX, Clock3, Lock, type LucideIcon } from 'lucide-react';

import type { AccountStatus, KycStatus, Role, UserResponse } from '../api/types';
import type { Tone } from '../app/parts';

export const ROLE_LABEL: Record<Role, string> = {
  FARMER: 'Khách hàng',
  PARTNER: 'Đối tác',
  PILOT: 'Phi công',
  ADMIN: 'Quản lý',
};

export const KYC_TAG: Record<KycStatus, { label: string; tone: Tone; icon: LucideIcon }> = {
  UNSUBMITTED: { label: 'Chưa nộp', tone: 'quiet', icon: CircleDashed },
  PENDING: { label: 'Chờ duyệt', tone: 'warn', icon: Clock3 },
  APPROVED: { label: 'Đã xác minh', tone: 'ok', icon: CircleCheck },
  REJECTED: { label: 'Bị từ chối', tone: 'bad', icon: CircleX },
};

export const ACCOUNT_TAG: Record<AccountStatus, { label: string; tone: Tone; icon: LucideIcon }> = {
  PENDING: { label: 'Chưa kích hoạt', tone: 'warn', icon: Clock3 },
  ACTIVE: { label: 'Đang dùng', tone: 'ok', icon: CircleCheck },
  LOCKED: { label: 'Đã khóa', tone: 'bad', icon: Lock },
};

/** Backend đặt email tạm có đuôi này khi tài khoản chưa có cả email lẫn số điện thoại riêng. */
const PLACEHOLDER_EMAIL = '@auth.agridrone.local';

export const realEmail = (user: UserResponse) => (user.email?.endsWith(PLACEHOLDER_EMAIL) ? null : user.email);

export const contactOf = (user: UserResponse) => user.phone ?? realEmail(user) ?? 'Chưa có liên hệ';

export const nameOf = (user: UserResponse) => user.fullName || 'Chưa đặt tên';

/** Thiếu ảnh nào thì chưa duyệt được danh tính. */
export function kycBlockers(user: UserResponse): string[] {
  const missing = [
    !user.kycIdNumber && 'số CCCD',
    !user.kycFrontKey && 'ảnh mặt trước',
    !user.kycBackKey && 'ảnh mặt sau',
    !user.kycSelfieKey && 'ảnh chân dung',
  ].filter(Boolean);
  return missing.length > 0 ? [`Hồ sơ còn thiếu ${missing.join(', ')}.`] : [];
}
