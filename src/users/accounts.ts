/** Quản lý tài khoản và vai trò. API theo admin-account-web-api.md. */
import type { AccountDetail, AccountStatus, Role } from '../api/types';
import { nameOf, realEmail } from './model';

export type RoleFilter = Role | 'ALL';
export type StatusFilter = AccountStatus | 'ALL';

export interface AccountQuery {
  role: RoleFilter;
  status: StatusFilter;
  search: string;
  /** Bắt đầu từ 0. */
  page: number;
}

export const ACCOUNT_PAGE_SIZE = 20;
/** Backend từ chối từ khóa dài hơn. */
const SEARCH_MAX = 100;

export function accountsPath({ role, status, search, page }: AccountQuery, size = ACCOUNT_PAGE_SIZE): string {
  const params = new URLSearchParams();
  if (role !== 'ALL') params.set('role', role);
  if (status !== 'ALL') params.set('status', status);
  const text = search.trim().slice(0, SEARCH_MAX);
  if (text) params.set('search', text);
  params.set('page', String(page));
  params.set('size', String(size));
  return `/admin/accounts?${params}`;
}

/** Hệ quả của việc đổi vai trò, để quản lý đọc trước khi xác nhận. */
export function roleChangeEffects(account: AccountDetail, next: Role): string[] {
  const name = nameOf(account);
  const effects: string[] = [];
  if (next === 'ADMIN') {
    effects.push(`${name} sẽ vào được trang quản lý này với toàn quyền.`);
    if (!realEmail(account)) effects.push('Tài khoản này chưa có email nên chưa đăng nhập web được.');
  }
  if (account.role === 'ADMIN') effects.push(`${name} sẽ mất quyền vào trang quản lý ngay lập tức.`);
  if (account.role === 'PILOT') effects.push(`${name} sẽ bị gỡ khỏi doanh nghiệp đang làm việc.`);
  if (account.role === 'PARTNER') effects.push('Hồ sơ phi công vẫn được giữ, có thể chuyển lại sau.');
  return effects;
}
