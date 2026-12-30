import { CircleCheck, CircleDashed, CircleX, Clock3, Lock, RotateCcw, type LucideIcon } from 'lucide-react';

import type { AccountStatus, KycStatus, Role, UserResponse } from '../api/types';
import type { Tone } from '../app/parts';
import { plain } from '../drones/model';

export const ROLE_LABEL: Record<Role, string> = {
  FARMER: 'Khách hàng',
  PARTNER: 'Phi công',
  // Backend còn vai trò này, FLOWS_SPEC không có. Ghi rõ mã để không lẫn với PARTNER.
  PILOT: 'Phi công (PILOT)',
  ADMIN: 'Quản lý',
};

export const KYC_TAG: Record<KycStatus, { label: string; tone: Tone; icon: LucideIcon }> = {
  UNSUBMITTED: { label: 'Chưa nộp', tone: 'quiet', icon: CircleDashed },
  RETRY_REQUIRED: { label: 'Cần nộp lại', tone: 'warn', icon: RotateCcw },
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

export const realEmail = (user: Pick<UserResponse, 'email'>) => (user.email?.endsWith(PLACEHOLDER_EMAIL) ? null : user.email);

export const contactOf = (user: Pick<UserResponse, 'phone' | 'email'>) => user.phone ?? realEmail(user) ?? 'Chưa có liên hệ';

export const nameOf = (user: Pick<UserResponse, 'fullName'>) => user.fullName || 'Chưa đặt tên';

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

/* Tra cứu thông tin cá nhân */

/** Thông tin mà thiếu thì không liên hệ được hoặc không biết ở đâu. */
export function missingInfo(user: UserResponse): string[] {
  return [!user.fullName && 'họ tên', !user.phone && 'điện thoại', !user.province && 'tỉnh, thành'].filter((m) => m !== false);
}

export type ProfileFilter = 'ALL' | 'FARMER' | 'PARTNER' | 'MISSING';

export function matchesProfile(user: UserResponse, filter: ProfileFilter): boolean {
  if (filter === 'ALL') return true;
  return filter === 'MISSING' ? missingInfo(user).length > 0 : user.role === filter;
}

/** Tìm không cần dấu; số điện thoại gõ liền hay cách đều được. */
export function queryProfiles(users: UserResponse[], filter: ProfileFilter, search: string): UserResponse[] {
  const words = plain(search).split(/\s+/).filter(Boolean);
  return users
    .filter((u) => matchesProfile(u, filter))
    .filter((u) => {
      const text = plain(`${u.fullName ?? ''} ${u.phone ?? ''} ${u.phone?.replaceAll(' ', '') ?? ''} ${realEmail(u) ?? ''} ${u.province ?? ''}`);
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'vi'));
}
