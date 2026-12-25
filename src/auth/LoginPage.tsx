import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState, type SubmitEvent } from 'react';

import { loginErrorText, parseLoginTarget, type LoginTarget } from './login';
import { lastEndReason } from './session';

const RESEND_SECONDS = 60;

export function LoginPage({ auth }: { auth: SupabaseClient['auth'] }) {
  const [entry, setEntry] = useState('');
  const [target, setTarget] = useState<LoginTarget | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function sendCode(to: LoginTarget) {
    setBusy(true);
    setError('');
    // Web không tạo tài khoản mới, chỉ cho tài khoản đã có đăng nhập.
    const { error: failure } = await auth.signInWithOtp({ ...to, options: { shouldCreateUser: false } });
    setBusy(false);
    if (failure) {
      setError(loginErrorText(failure));
      return;
    }
    setTarget(to);
    setCode('');
    setWait(RESEND_SECONDS);
  }

  function submitEntry(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const to = parseLoginTarget(entry);
    if (to) void sendCode(to);
    else setError('Nhập số điện thoại 10 số hoặc một địa chỉ email.');
  }

  async function submitCode(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!target) return;
    const token = code.replace(/\s/g, '');
    if (!/^\d{6,8}$/.test(token)) {
      setError('Mã gồm 6 chữ số.');
      return;
    }
    setBusy(true);
    setError('');
    const { error: failure } = await auth.verifyOtp(
      'phone' in target ? { ...target, token, type: 'sms' } : { ...target, token, type: 'email' },
    );
    // Đúng mã thì AuthGate tự chuyển vào trang quản lý.
    if (failure) {
      setBusy(false);
      setError(loginErrorText(failure));
    }
  }

  const reason = lastEndReason();

  return (
    <main className="gate">
      <title>Đăng nhập | AgriDrone</title>
      <section className="panel gate-panel">
        <p className="brand">
          <img src="/favicon.svg" alt="" width="34" height="34" />
          AgriDrone
        </p>
        <h1>{target ? 'Nhập mã xác nhận' : 'Đăng nhập trang quản lý'}</h1>

        {target ? (
          <form key="code" onSubmit={(e) => void submitCode(e)} noValidate>
            <div className="field">
              <label htmlFor="code">Mã đã gửi tới {'phone' in target ? target.phone : target.email}</label>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                value={code}
                aria-invalid={error !== ''}
                aria-describedby="login-error"
                onChange={(e) => setCode(e.target.value)}
              />
              <p id="login-error" role="alert" data-tone="bad">
                {error}
              </p>
            </div>
            <button type="submit" className="button button-main" disabled={busy}>
              {busy ? 'Đang kiểm tra' : 'Đăng nhập'}
            </button>
            <div className="gate-more">
              <button
                type="button"
                className="button button-quiet"
                disabled={busy || wait > 0}
                onClick={() => void sendCode(target)}
              >
                {wait > 0 ? `Gửi lại sau ${wait} giây` : 'Gửi lại mã'}
              </button>
              <button
                type="button"
                className="button button-quiet"
                onClick={() => {
                  setTarget(null);
                  setError('');
                }}
              >
                Đổi tài khoản
              </button>
            </div>
          </form>
        ) : (
          <form key="entry" onSubmit={submitEntry} noValidate>
            {reason && <p data-tone="warn">{reason}</p>}
            <div className="field">
              <label htmlFor="entry">Số điện thoại hoặc email</label>
              <input
                id="entry"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus
                value={entry}
                aria-invalid={error !== ''}
                aria-describedby="login-error"
                onChange={(e) => setEntry(e.target.value)}
              />
              <p id="login-error" role="alert" data-tone="bad">
                {error}
              </p>
            </div>
            <button type="submit" className="button button-main" disabled={busy}>
              {busy ? 'Đang gửi mã' : 'Gửi mã'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
