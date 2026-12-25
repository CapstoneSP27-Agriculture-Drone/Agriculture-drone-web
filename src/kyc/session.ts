/** API duyệt hồ sơ, dùng chung phiên đăng nhập của cả web. */
import { accessToken, endSession, supabase } from '../auth/session';
import { createKycApi, type KycApi } from './api';

export const kycApi: KycApi = createKycApi(import.meta.env.VITE_API_URL ?? '', {
  getToken: async () => (await accessToken()) ?? null,
  refreshToken: async () => (await supabase?.auth.refreshSession())?.data.session?.access_token ?? null,
  onExpired: () => void endSession('Phiên đăng nhập đã hết hạn. Đăng nhập lại để tiếp tục.'),
});
