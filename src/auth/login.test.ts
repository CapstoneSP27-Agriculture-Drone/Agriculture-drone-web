import { describe, expect, it } from 'vitest';

import { loginErrorText, parseLoginTarget } from './login';

describe('ô đăng nhập', () => {
  it.each(['0901234567', '090 123 4567', '+84901234567', '84901234567', '090.123.4567'])('nhận số %s', (raw) => {
    expect(parseLoginTarget(raw)).toEqual({ phone: '+84901234567' });
  });

  it('nhận email, bỏ khoảng trắng và chữ hoa', () => {
    expect(parseLoginTarget(' Quanly@Example.com ')).toEqual({ email: 'quanly@example.com' });
  });

  it.each(['', '12345', '09012345678', 'quanly@', 'quan ly@example.com'])('từ chối "%s"', (raw) => {
    expect(parseLoginTarget(raw)).toBeNull();
  });

  it('báo lỗi bằng tiếng Việt theo mã của Supabase', () => {
    expect(loginErrorText({ code: 'otp_disabled', status: 422 })).toContain('Chưa có tài khoản');
    expect(loginErrorText({ code: 'over_sms_send_rate_limit', status: 429 })).toContain('Đợi một phút');
  });
});
