import type { SupabaseClient } from '@supabase/supabase-js';
import { ArrowLeft } from 'lucide-react';
import { lazy, Suspense, useEffect, useState, type SubmitEvent } from 'react';

import { ApiError } from '../api/client';
import { INVALID_OTP, INVALID_EMAIL, loginErrorText, parseOtp, parseEmail, requestOtp, verifyOtp } from './login';
import { lastEndReason } from './session';

const HomeStage = lazy(() => import('../home/HomeStage'));

const RESEND_SECONDS = 60;

export function LoginPage({ auth }: { auth: SupabaseClient['auth'] }) {
  const [entry, setEntry] = useState('');
  /** Email đã được gửi mã. null: đang ở bước nhập email. */
  const [email, setEmail] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'send' | 'verify' | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function sendCode(to: string) {
    setBusy('send');
    setError('');
    try {
      await requestOtp(to);
      setEmail(to);
      setCode('');
      setWait(RESEND_SECONDS);
    } catch (failure) {
      setError(loginErrorText(failure, 'email'));
      if (failure instanceof ApiError && failure.code === 'OTP_TOO_SOON') setWait(RESEND_SECONDS);
    } finally {
      setBusy(null);
    }
  }

  function submitEmail(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const to = parseEmail(entry);
    if (to) void sendCode(to);
    else setError(INVALID_EMAIL);
  }

  async function submitCode(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email || busy) return;
    const otp = parseOtp(code);
    if (!otp) {
      setError(INVALID_OTP);
      return;
    }
    setBusy('verify');
    setError('');
    try {
      const { accessToken, refreshToken } = await verifyOtp(email, otp);
      // Giao phiên cho supabase-js tự lưu và làm mới. Lưu xong thì AuthGate tự chuyển vào trang quản lý.
      const { error: failure } = await auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
      if (failure) setError('Mã đúng nhưng không mở được phiên đăng nhập. Gửi mã mới rồi thử lại.');
    } catch (failure) {
      setError(loginErrorText(failure, 'otp'));
    } finally {
      setBusy(null);
    }
  }

  const reason = lastEndReason();
  const errorLine = (
    <p id="login-error" role="alert" data-tone="bad">
      {error}
    </p>
  );

  return (
    <main className="login">
      <title>Đăng nhập | AgriDrone</title>
      <section className="panel login-panel">
        <p className="brand">
          <img src="/favicon.svg" alt="" width="34" height="34" />
          AgriDrone
        </p>

        {email ? (
          <form key="code" onSubmit={(e) => void submitCode(e)} noValidate>
            <div className="login-title">
              <h1>Nhập mã xác nhận</h1>
              <p>
                Mã đã gửi tới <b>{email}</b>. Không thấy thì xem cả thư rác.
              </p>
            </div>
            <div className="field">
              <label htmlFor="code">Mã xác nhận</label>
              <input
                id="code"
                className="login-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                value={code}
                aria-invalid={error !== ''}
                aria-describedby="login-error"
                onChange={(e) => setCode(e.target.value)}
              />
              {errorLine}
            </div>
            <button type="submit" className="button button-main" disabled={busy !== null}>
              {busy === 'verify' ? 'Đang kiểm tra' : 'Đăng nhập'}
            </button>
            <div className="gate-more">
              <button
                type="button"
                className="button button-quiet"
                disabled={busy !== null}
                onClick={() => {
                  setEmail(null);
                  setError('');
                }}
              >
                <ArrowLeft aria-hidden size={18} />
                Đổi email
              </button>
              <button
                type="button"
                className="button button-quiet"
                disabled={busy !== null || wait > 0}
                onClick={() => void sendCode(email)}
              >
                {busy === 'send' ? 'Đang gửi mã' : wait > 0 ? `Gửi lại sau ${wait} giây` : 'Gửi lại mã'}
              </button>
            </div>
          </form>
        ) : (
          <form key="email" onSubmit={submitEmail} noValidate>
            <div className="login-title">
              <h1>Đăng nhập trang quản lý</h1>
              <p>Nhập email của tài khoản quản lý để nhận mã xác nhận.</p>
            </div>
            {reason && <p data-tone="warn">{reason}</p>}
            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                autoFocus
                value={entry}
                aria-invalid={error !== ''}
                aria-describedby="login-error"
                onChange={(e) => setEntry(e.target.value)}
              />
              {errorLine}
            </div>
            <button type="submit" className="button button-main" disabled={busy !== null}>
              {busy === 'send' ? 'Đang gửi mã' : 'Gửi mã'}
            </button>
          </form>
        )}

        <small>Khách hàng và phi công đăng nhập trên app AgriDrone.</small>
      </section>
      <div className="login-stage">
        <Suspense fallback={null}>
          <HomeStage />
        </Suspense>
      </div>
    </main>
  );
}
