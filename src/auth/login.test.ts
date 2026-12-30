import { afterEach, describe, expect, it, vi } from 'vitest';

import { toApiError } from '../api/client';
import { loginErrorText, parseOtp, parseEmail, requestOtp, verifyOtp } from './login';

afterEach(() => vi.unstubAllGlobals());

describe('ô đăng nhập', () => {
  it('nhận email, bỏ khoảng trắng và chữ hoa', () => {
    expect(parseEmail(' Quanly@Example.com ')).toBe('quanly@example.com');
  });

  it.each(['', '0901234567', 'quanly@', 'quanly@example', 'quan ly@example.com'])('từ chối "%s"', (raw) => {
    expect(parseEmail(raw)).toBeNull();
  });

  it('nhận mã 6 đến 10 chữ số, bỏ khoảng trắng', () => {
    expect(parseOtp(' 123 456 ')).toBe('123456');
    expect(parseOtp('1234567890')).toBe('1234567890');
    for (const raw of ['', '12345', '12345678901', '12345a']) expect(parseOtp(raw)).toBeNull();
  });
});

describe('API đăng nhập', () => {
  it('gửi mã: 204 không có nội dung vẫn là thành công, không kèm Authorization', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    await requestOtp('quanly@example.com');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toMatch(/\/admin\/auth\/otp$/);
    expect(init).toMatchObject({ method: 'POST', body: '{"email":"quanly@example.com"}' });
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
  });

  it('kiểm tra mã: giữ mã lỗi của backend', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ code: 'NOT_ADMIN' }, { status: 403 })));
    await expect(verifyOtp('quanly@example.com', '123456')).rejects.toMatchObject({ status: 403, code: 'NOT_ADMIN' });
  });

  it('báo lỗi bằng tiếng Việt theo mã của backend', () => {
    expect(loginErrorText(toApiError(404, { code: 'ACCOUNT_NOT_FOUND' }), 'email')).toContain('Chưa có tài khoản');
    expect(loginErrorText(toApiError(429, { code: 'OTP_TOO_SOON' }), 'email')).toContain('một phút');
    expect(loginErrorText(toApiError(400, { code: 'VALIDATION_ERROR' }), 'email')).toContain('Email không hợp lệ');
    expect(loginErrorText(toApiError(400, { code: 'VALIDATION_ERROR' }), 'otp')).toContain('6 đến 10 chữ số');
    expect(loginErrorText(toApiError(0, { code: 'NETWORK' }), 'email')).toContain('Không kết nối được');
  });
});
