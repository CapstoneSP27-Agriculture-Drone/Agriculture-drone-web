import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';

import { errorText, get } from '../api/client';
import { LIVE } from '../api/config';
import type { UserResponse } from '../api/types';
import { LoginPage } from './LoginPage';
import { ManagerContext } from './manager';
import { endSession, supabase } from './session';

/** Chặn mọi trang cho tới khi biết chắc người dùng là quản lý. Chạy bằng dữ liệu mẫu thì không cần đăng nhập. */
export function AuthGate({ children }: { children: ReactNode }) {
  if (!LIVE) return children;
  if (!supabase) {
    return (
      <Notice title="Thiếu cấu hình đăng nhập">
        <p>
          Đã có <code>VITE_API_URL</code> nhưng chưa có <code>VITE_SUPABASE_URL</code> hoặc{' '}
          <code>VITE_SUPABASE_ANON_KEY</code>. Điền vào <code>.env.local</code> rồi chạy lại web.
        </p>
      </Notice>
    );
  }
  return <SessionGate auth={supabase.auth}>{children}</SessionGate>;
}

function SessionGate({ auth, children }: { auth: SupabaseClient['auth']; children: ReactNode }) {
  const queryClient = useQueryClient();
  // undefined: đang đọc phiên đã lưu trên máy.
  const [session, setSession] = useState<Session | null>();

  useEffect(() => {
    const { data } = auth.onAuthStateChange((_event, next) => {
      setSession(next);
      // Không để người đăng nhập sau thấy dữ liệu của người trước.
      if (!next) queryClient.clear();
    });
    return () => data.subscription.unsubscribe();
  }, [auth, queryClient]);

  if (session === undefined) return <Notice title="Đang mở phiên đăng nhập" busy />;
  if (session === null) return <LoginPage auth={auth} />;
  return <RoleGate userId={session.user.id}>{children}</RoleGate>;
}

function RoleGate({ userId, children }: { userId: string; children: ReactNode }) {
  const me = useQuery({ queryKey: ['me', userId], queryFn: () => get<UserResponse>('/users/me') });

  if (me.isPending) return <Notice title="Đang kiểm tra tài khoản" busy />;
  if (!me.data) {
    return (
      <Notice title="Chưa mở được trang quản lý">
        <p role="alert">{errorText(me.error)}</p>
        <button type="button" className="button button-main" onClick={() => void me.refetch()} disabled={me.isFetching}>
          Thử lại
        </button>
        <SignOutButton />
      </Notice>
    );
  }
  if (me.data.role !== 'ADMIN') {
    return (
      <Notice title="Tài khoản này không phải quản lý">
        <p>Web chỉ dành cho nhân viên quản lý. Khách hàng và phi công dùng app AgriDrone trên điện thoại.</p>
        <SignOutButton />
      </Notice>
    );
  }
  return <ManagerContext value={me.data}>{children}</ManagerContext>;
}

function SignOutButton() {
  return (
    <button type="button" className="button button-quiet" onClick={() => void endSession()}>
      Đăng nhập tài khoản khác
    </button>
  );
}

function Notice({ title, busy = false, children }: { title: string; busy?: boolean; children?: ReactNode }) {
  return (
    <main className="gate">
      <title>AgriDrone Quản lý</title>
      <section className="panel gate-panel" aria-busy={busy}>
        <h1 role={busy ? 'status' : undefined}>{title}</h1>
        {children}
      </section>
    </main>
  );
}
