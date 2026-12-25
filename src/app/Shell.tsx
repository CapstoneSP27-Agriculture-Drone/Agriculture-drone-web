import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';

import { useManager } from '../auth/manager';
import { endSession } from '../auth/session';

const NAV = [
  {
    to: '/nguoi-dung',
    label: 'Quản lý người dùng',
    children: [
      { to: '/nguoi-dung/vuon', label: 'Quản lý vườn' },
      { to: '/nguoi-dung/thong-tin-ca-nhan', label: 'Quản lý thông tin cá nhân' },
    ],
  },
  {
    to: '/doi-tac',
    label: 'Quản lý đối tác',
    children: [{ to: '/doi-tac/drone', label: 'Quản lý drone' }],
  },
  { to: '/hop-dong', label: 'Quản lý hợp đồng', children: [] },
  { to: '/khu-vuc-bay', label: 'Quản lý khu vực bay', children: [] },
  { to: '/gia-va-quy-dinh', label: 'Giá và quy định', children: [] },
];

export function Shell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const manager = useManager();
  const closeMenu = () => setMenuOpen(false);
  const isUnder = (to: string) => pathname === to || pathname.startsWith(`${to}/`);

  return (
    <div className="shell">
      <a className="skip-link" href="#noi-dung">
        Tới nội dung chính
      </a>
      <header className="side" data-open={menuOpen}>
        <div className="side-top">
          <NavLink to="/" className="brand" onClick={closeMenu}>
            <img src="/favicon.svg" alt="" width="34" height="34" />
            AgriDrone
          </NavLink>
          <button
            type="button"
            className="menu-button"
            aria-expanded={menuOpen}
            aria-controls="menu-chinh"
            aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
        </div>
        <nav id="menu-chinh" aria-label="Menu chính">
          <ul>
            {NAV.map((group) => {
              // /doi-tac/<id> là trang đối tác, còn /doi-tac/drone là mục con.
              const active = isUnder(group.to) && !group.children.some((c) => isUnder(c.to));
              return (
                <li key={group.to}>
                  <Link
                    to={group.to}
                    className={active ? 'nav-group active' : 'nav-group'}
                    aria-current={active ? 'page' : undefined}
                    onClick={closeMenu}
                  >
                    {group.label}
                  </Link>
                  {group.children.length > 0 && (
                    <ul className="nav-children">
                      {group.children.map((item) => (
                        <li key={item.to}>
                          <NavLink to={item.to} className="nav-item" onClick={closeMenu}>
                            {item.label}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="side-note">
          {manager && (
            <>
              <b>{manager.fullName ?? manager.phone ?? manager.email}</b>
              <button type="button" className="button button-quiet" onClick={() => void endSession()}>
                Đăng xuất
              </button>
            </>
          )}
          <p>
            Phiên bản {__APP_VERSION__}
            {!manager && ', đang dùng dữ liệu mẫu'}
          </p>
        </div>
      </header>
      <main id="noi-dung" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
