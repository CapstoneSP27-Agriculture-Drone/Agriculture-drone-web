import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router';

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
  { to: '/khu-vuc-bay', label: 'Quản lý khu vực bay', children: [] },
];

export function Shell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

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
            {NAV.map((group) => (
              <li key={group.to}>
                <NavLink to={group.to} end={group.children.length > 0} className="nav-group" onClick={closeMenu}>
                  {group.label}
                </NavLink>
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
            ))}
          </ul>
        </nav>
        <p className="side-note">Phiên bản {__APP_VERSION__}, đang dùng dữ liệu mẫu</p>
      </header>
      <main id="noi-dung" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
