/** DỮ LIỆU MẪU: khách có vườn. Tên và số điện thoại đều là bịa. */
export interface Customer {
  id: string;
  name: string;
  phone: string;
  province: string;
}

const customer = (key: string, name: string, tail: number, province: string): Customer => ({
  id: `kh-${key}`, name, phone: `0900 000 ${tail}`, province,
});

export const CUSTOMERS = {
  bay: customer('bay', 'Lê Văn Bảy', 301, 'Cần Thơ'),
  hoa: customer('hoa', 'Nguyễn Thị Hoa', 302, 'Cần Thơ'),
  quan: customer('quan', 'Trần Minh Quân', 303, 'Cần Thơ'),
  ut: customer('ut', 'Phạm Văn Út', 304, 'Đồng Tháp'),
  lanh: customer('lanh', 'Đỗ Thị Lành', 305, 'Đồng Tháp'),
  nam: customer('nam', 'Ngô Hoàng Nam', 306, 'Đồng Tháp'),
  loi: customer('loi', 'Huỳnh Văn Lợi', 307, 'An Giang'),
  tuyet: customer('tuyet', 'Cao Thị Tuyết', 308, 'An Giang'),
  duc: customer('duc', 'Dương Văn Đức', 309, 'An Giang'),
  viet: customer('viet', 'Lâm Quốc Việt', 310, 'Vĩnh Long'),
  anh: customer('anh', 'Tô Ngọc Ánh', 311, 'Vĩnh Long'),
  sang: customer('sang', 'Châu Văn Sang', 312, 'Cà Mau'),
  son: customer('son', 'Thạch Sơn', 313, 'Cần Thơ'),
  nga: customer('nga', 'Mai Thị Nga', 314, 'An Giang'),
  vinh: customer('vinh', 'Bành Thế Vinh', 315, 'Cần Thơ'),
} satisfies Record<string, Customer>;
