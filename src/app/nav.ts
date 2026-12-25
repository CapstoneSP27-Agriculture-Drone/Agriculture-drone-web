export interface NavItem {
  to: string;
  label: string;
}

/** Khối có mục con thì bấm để sổ ra, không có thì là liên kết thẳng tới trang. */
export type NavBlock = NavItem | { label: string; items: NavItem[] };

export const NAV: NavBlock[] = [
  {
    label: 'Quản lý người dùng',
    items: [
      { to: '/nguoi-dung', label: 'Danh sách người dùng' },
      { to: '/nguoi-dung/vuon', label: 'Quản lý vườn' },
      { to: '/nguoi-dung/thong-tin-ca-nhan', label: 'Quản lý thông tin cá nhân' },
    ],
  },
  {
    label: 'Quản lý đối tác',
    items: [
      { to: '/doi-tac', label: 'Danh sách đối tác' },
      { to: '/doi-tac/drone', label: 'Quản lý drone' },
    ],
  },
  { to: '/hop-dong', label: 'Quản lý hợp đồng' },
  { to: '/khu-vuc-bay', label: 'Quản lý khu vực bay' },
  { to: '/gia-va-quy-dinh', label: 'Giá và quy định' },
];

/** Mục khớp sâu nhất: /doi-tac/<id> thuộc danh sách đối tác, còn /doi-tac/drone/<id> thuộc drone. */
export function findPlace(pathname: string): { block: string; to: string } | undefined {
  return NAV.flatMap((block) =>
    ('items' in block ? block.items : [block]).map(({ to }) => ({ block: block.label, to })),
  )
    .filter(({ to }) => pathname === to || pathname.startsWith(`${to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0];
}
