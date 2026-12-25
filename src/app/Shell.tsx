import { ChevronDown, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';

import { useManager } from '../auth/manager';
import { endSession } from '../auth/session';
import { findPlace, NAV, type NavItem } from './nav';

export function Shell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const manager = useManager();
  const closeMenu = () => setMenuOpen(false);

  // Sang khối khác thì khối đó tự sổ ra; khối đang mở giữ nguyên để menu không nhảy dưới con trỏ.
  const place = findPlace(pathname);
  const [openBlocks, setOpenBlocks] = useState(place ? [place.block] : []);
  const [lastBlock, setLastBlock] = useState(place?.block);
  if (place?.block !== lastBlock) {
    setLastBlock(place?.block);
    if (place && !openBlocks.includes(place.block)) setOpenBlocks([...openBlocks, place.block]);
  }
  const toggleBlock = (label: string) =>
    setOpenBlocks((open) => (open.includes(label) ? open.filter((l) => l !== label) : [...open, label]));

  const link = ({ to, label }: NavItem, className: string) => (
    <Link to={to} className={className} aria-current={place?.to === to ? 'page' : undefined} onClick={closeMenu}>
      {label}
    </Link>
  );

  return (
    <div className="shell">
      <a className="skip-link" href="#noi-dung">
        Tới nội dung chính
      </a>
      <header className="side" data-open={menuOpen}>
        <div className="side-top">
          <Link to="/" className="brand" onClick={closeMenu}>
            <img src="/favicon.svg" alt="" width="34" height="34" />
            AgriDrone
          </Link>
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
            {NAV.map((block, index) => {
              if (!('items' in block)) return <li key={block.label}>{link(block, 'nav-group')}</li>;
              const open = openBlocks.includes(block.label);
              const listId = `menu-con-${index}`;
              return (
                <li key={block.label}>
                  <button
                    type="button"
                    className="nav-group"
                    aria-expanded={open}
                    aria-controls={listId}
                    data-here={place?.block === block.label}
                    onClick={() => toggleBlock(block.label)}
                  >
                    {block.label}
                    <ChevronDown aria-hidden />
                  </button>
                  <div id={listId} className="nav-drop" data-open={open} inert={!open}>
                    <ul className="nav-children">
                      {block.items.map((item) => (
                        <li key={item.to}>{link(item, 'nav-item')}</li>
                      ))}
                    </ul>
                  </div>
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
