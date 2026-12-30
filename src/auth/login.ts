/** Đăng nhập quản lý bằng email và mã OTP, qua backend. API theo admin-login-web-api.md. */
import { ApiError, errorText, postPublic } from '../api/client';
import type { AdminSession } from '../api/types';

/** Đọc email, bỏ khoảng trắng hai đầu và chữ hoa. Trả null khi không hợp lệ. */
export function parseEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

/** Đọc mã OTP, bỏ khoảng trắng. Trả null khi không đủ 6 đến 10 chữ số. */
export function parseOtp(raw: string): string | null {
  const otp = raw.replace(/\s/g, '');
  return /^\d{6,10}$/.test(otp) ? otp : null;
}

export async function requestOtp(email: string): Promise<void> {
  await postPublic('/admin/auth/otp', { email });
}

export async function verifyOtp(email: string, otp: string): Promise<AdminSession> {
  return (await postPublic('/admin/auth/verify', { email, otp })).json() as Promise<AdminSession>;
}

export const INVALID_EMAIL = 'Email không hợp lệ. Nhập dạng ten@congty.vn.';
export const INVALID_OTP = 'Mã gồm 6 đến 10 chữ số.';

const MESSAGES: Record<string, string> = {
  ACCOUNT_NOT_FOUND: 'Chưa có tài khoản nào dùng email này.',
  OTP_HOURLY_LIMIT: 'Email này đã xin mã quá nhiều lần. Thử lại sau một giờ.',
  OTP_TOO_SOON: 'Gửi mã quá nhanh. Đợi ít nhất một phút rồi gửi lại.',
  EMAIL_SEND_FAILED: 'Không gửi được email. Thử lại sau ít phút.',
  EMAIL_NOT_CONFIGURED: 'Hệ thống chưa bật gửi mã qua email. Liên hệ người phụ trách kỹ thuật.',
  AUTH_UNAVAILABLE: 'Dịch vụ đăng nhập đang gián đoạn. Thử lại sau ít phút.',
  OTP_INVALID_OR_EXPIRED: 'Mã không đúng hoặc đã hết hạn. Nhập lại hoặc gửi mã mới.',
  NOT_ADMIN: 'Tài khoản này không có quyền vào trang quản lý. Khách hàng và phi công dùng app AgriDrone.',
  ACCOUNT_LOCKED: 'Tài khoản này đã bị khóa.',
  TOO_MANY_ATTEMPTS: 'Nhập sai quá nhiều lần. Thử lại sau ít phút.',
};

/** Backend dùng chung VALIDATION_ERROR cho email và mã, nên phải biết đang ở bước nào. */
export function loginErrorText(error: unknown, step: 'email' | 'otp'): string {
  if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') return step === 'email' ? INVALID_EMAIL : INVALID_OTP;
  return (error instanceof ApiError && MESSAGES[error.code]) || errorText(error);
}
