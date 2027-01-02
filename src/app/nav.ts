export interface NavItem {
  to: string;
  label: string;
}

/** Khối có mục con thì bấm để sổ ra, không có thì là liên kết thẳng tới trang. */
export type NavBlock = NavItem | { label: string; items: NavItem[] };

export const NAV: NavBlock[] = [
  { to: '/', label: 'Trang chủ' },
  {
    label: 'Quản lý người dùng',
    items: [
      { to: '/nguoi-dung', label: 'Danh sách người dùng' },
      { to: '/nguoi-dung/tai-khoan', label: 'Quản lý tài khoản' },
      { to: '/nguoi-dung/vuon', label: 'Quản lý vườn' },
      { to: '/nguoi-dung/thong-tin-ca-nhan', label: 'Quản lý thông tin cá nhân' },
      { to: '/nguoi-dung/kyc', label: 'Duyệt hồ sơ KYC' },
    ],
  },
  {
    label: 'Quản lý phi công',
    items: [
      { to: '/phi-cong', label: 'Danh sách phi công' },
      { to: '/phi-cong/drone', label: 'Quản lý drone' },
    ],
  },
  { to: '/hop-dong', label: 'Quản lý hợp đồng' },
  { to: '/vi-san', label: 'Ví sàn & Rút tiền' },
  { to: '/khu-vuc-bay', label: 'Quản lý khu vực bay' },
  { to: '/gia-va-quy-dinh', label: 'Giá và quy định' },
];

/** Mục khớp sâu nhất: /phi-cong/<id> thuộc danh sách phi công, còn /phi-cong/drone/<id> thuộc drone. */
export function findPlace(pathname: string): { block: string; to: string } | undefined {
  return NAV.flatMap((block) =>
    ('items' in block ? block.items : [block]).map(({ to }) => ({ block: block.label, to })),
  )
    .filter(({ to }) => pathname === to || pathname.startsWith(`${to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0];
}
