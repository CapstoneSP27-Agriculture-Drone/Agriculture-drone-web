import { describe, expect, it } from 'vitest';

import { sampleRequest } from '../api/sample';
import type { AccountDetail, AccountRow, Page } from '../api/types';
import { accountsPath, roleChangeEffects } from './accounts';

const account = (over: Partial<AccountDetail> = {}): AccountDetail => ({
  id: 'u1', fullName: 'Lan', phone: '+84900000001', email: 'lan@example.com', role: 'FARMER', status: 'ACTIVE',
  kycStatus: 'APPROVED', createdAt: '2026-12-01T00:00:00Z', province: null, addressText: null,
  updatedAt: '2026-12-01T00:00:00Z', version: 0, assignableRoles: ['ADMIN'], ...over,
});

describe('đường dẫn danh sách tài khoản', () => {
  it('bỏ tham số không lọc', () => {
    expect(accountsPath({ role: 'ALL', status: 'ALL', search: '  ', page: 0 })).toBe('/admin/accounts?page=0&size=20');
  });

  it('mã hóa từ khóa và giữ bộ lọc', () => {
    expect(accountsPath({ role: 'ADMIN', status: 'LOCKED', search: '+84 & a', page: 2 })).toBe(
      '/admin/accounts?role=ADMIN&status=LOCKED&search=%2B84+%26+a&page=2&size=20',
    );
  });
});

describe('hệ quả đổi vai trò', () => {
  it('cấp quyền quản lý cho người chưa có email thì cảnh báo', () => {
    expect(roleChangeEffects(account(), 'ADMIN')).toHaveLength(1);
    expect(roleChangeEffects(account({ email: null }), 'ADMIN').join()).toContain('chưa có email');
    expect(roleChangeEffects(account({ email: 'x@auth.agridrone.local' }), 'ADMIN').join()).toContain('chưa có email');
  });

  it('bỏ quyền quản lý và gỡ khỏi doanh nghiệp', () => {
    expect(roleChangeEffects(account({ role: 'ADMIN' }), 'FARMER').join()).toContain('mất quyền');
    expect(roleChangeEffects(account({ role: 'PILOT' }), 'FARMER').join()).toContain('gỡ khỏi doanh nghiệp');
  });
});

describe('dữ liệu mẫu', () => {
  it('lọc, đổi vai trò và chặn bản cũ', () => {
    const list = sampleRequest('GET', accountsPath({ role: 'FARMER', status: 'ACTIVE', search: '0900000201', page: 0 })) as Page<AccountRow>;
    expect(list.items.map((u) => u.id)).toEqual(['kh-loc']);
    const before = sampleRequest('GET', '/admin/accounts/kh-loc') as AccountDetail;
    expect(before.assignableRoles).toEqual(['ADMIN']);
    const body = { role: 'ADMIN', version: before.version };
    const after = sampleRequest('PATCH', '/admin/accounts/kh-loc/role', body) as AccountDetail;
    expect(after).toMatchObject({ role: 'ADMIN', version: before.version + 1, assignableRoles: ['FARMER'] });
    expect(() => sampleRequest('PATCH', '/admin/accounts/kh-loc/role', body)).toThrow();
  });
});
