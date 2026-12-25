/** Đăng nhập bằng mã OTP: số điện thoại theo FLOWS_SPEC §2, email theo cách app mobile đang chạy. */

export type LoginTarget = { phone: string } | { email: string };

/** Đọc ô nhập: có @ là email, còn lại là số điện thoại Việt Nam. Trả null khi không hợp lệ. */
export function parseLoginTarget(raw: string): LoginTarget | null {
  const text = raw.trim();
  if (text.includes('@')) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? { email: text.toLowerCase() } : null;
  const match = /^(?:\+?84|0)(\d{9})$/.exec(text.replace(/[\s.()-]/g, ''));
  return match ? { phone: `+84${match[1]}` } : null;
}

export function loginErrorText(error: { code?: string; status?: number; name?: string }): string {
  switch (error.code) {
    case 'otp_expired':
      return 'Mã không đúng hoặc đã hết hạn. Nhập lại hoặc gửi mã mới.';
    case 'otp_disabled':
    case 'signup_disabled':
    case 'user_not_found':
      return 'Chưa có tài khoản nào dùng thông tin này.';
    case 'phone_provider_disabled':
      return 'Hệ thống chưa bật gửi mã qua SMS. Dùng email thay cho số điện thoại.';
    case 'sms_send_failed':
      return 'Không gửi được SMS. Dùng email hoặc thử lại sau.';
  }
  if (error.status === 429) return 'Gửi mã quá nhanh. Đợi một phút rồi thử lại.';
  if (error.name === 'AuthRetryableFetchError')
    return 'Không kết nối được máy chủ đăng nhập. Kiểm tra mạng rồi thử lại.';
  return 'Không đăng nhập được. Thử lại sau ít phút.';
}
