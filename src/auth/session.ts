/** Phiên đăng nhập Supabase, dùng chung dự án với app mobile. Backend kiểm tra token này ở mọi API. */
import { createClient } from '@supabase/supabase-js';

import { LIVE } from '../api/config';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = LIVE && url && anonKey ? createClient(url, anonKey) : null;

let endReason = '';

/** Vì sao phiên trước kết thúc, để màn hình đăng nhập nói lại cho người dùng. */
export const lastEndReason = () => endReason;

export async function accessToken(): Promise<string | undefined> {
  return (await supabase?.auth.getSession())?.data.session?.access_token;
}

export async function endSession(reason = ''): Promise<void> {
  endReason = reason;
  // Chỉ thoát trên máy này, không đá phiên trên điện thoại của người dùng.
  await supabase?.auth.signOut({ scope: 'local' });
}
