/**
 * DỮ LIỆU MẪU để dựng giao diện. Ranh, bán kính và thời hạn của mọi vùng cấm đều là bịa, kể cả vùng quanh
 * sân bay có thật: KHÔNG dùng để quyết định bay. Vườn, hợp đồng và người cũng là bịa.
 * Ngày tính từ hôm nay để luôn có đủ vùng đang cấm, sắp cấm và đã hết hạn.
 */
import type { CropType } from '../drones/model';
import { circleRing, type Garden, type LatLng, type NoFlyZone, type OpenOrderState, type ServiceArea, type UpcomingOrder } from './model';

const dayFromNow = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

export const SAMPLE_ZONES: NoFlyZone[] = [
  { id: 'z1', name: 'Quanh sân bay Cần Thơ', ring: circleRing([10.0851, 105.7119], 8), validFrom: '2026-01-01', validTo: null },
  { id: 'z2', name: 'Quanh sân bay Rạch Giá', ring: circleRing([9.958, 105.1338], 6), validFrom: '2026-01-01', validTo: null },
  { id: 'z3', name: 'Quanh sân bay Cà Mau', ring: circleRing([9.1777, 105.1778], 6), validFrom: '2026-01-01', validTo: null },
  {
    id: 'z4', name: 'Kéo đường dây điện, Cao Lãnh', validFrom: dayFromNow(-4), validTo: dayFromNow(10),
    ring: [[10.512, 105.585], [10.528, 105.662], [10.489, 105.704], [10.441, 105.668], [10.452, 105.594]],
  },
  {
    id: 'z5', name: 'Diễn tập cứu hộ trên sông Hậu', validFrom: dayFromNow(11), validTo: dayFromNow(14),
    ring: [[10.452, 105.398], [10.436, 105.472], [10.362, 105.534], [10.318, 105.497], [10.378, 105.401]],
  },
  {
    id: 'z6', name: 'Bắn pháo hoa bến Ninh Kiều', validFrom: dayFromNow(8), validTo: dayFromNow(9),
    ring: circleRing([10.0335, 105.788], 3),
  },
  {
    id: 'z7', name: 'Lễ hội đua ghe Sóc Trăng', validFrom: dayFromNow(-32), validTo: dayFromNow(-30),
    ring: [[9.628, 105.944], [9.631, 106.002], [9.582, 106.008], [9.577, 105.951]],
  },
];

/** Thửa chữ nhật nghiêng, đúng diện tích đã khai. */
function plot([lat, lng]: LatLng, areaHa: number, tilt: number): LatLng[] {
  const long = Math.sqrt(areaHa * 1.8) * 0.1;
  const short = (areaHa * 0.01) / long;
  const kx = 111.32 * Math.cos((lat * Math.PI) / 180);
  return ([[-1, -1], [-1, 1], [1, 1], [1, -1]] as const).map(([u, v]) => {
    const x = (u * long) / 2;
    const y = (v * short) / 2;
    return [
      lat + (x * Math.sin(tilt) + y * Math.cos(tilt)) / 111.32,
      lng + (x * Math.cos(tilt) - y * Math.sin(tilt)) / kx,
    ];
  });
}

const garden = (id: string, name: string, owner: string, cropType: CropType, areaHa: number, at: LatLng, tilt = 0.4): Garden => ({
  id, name, owner, cropType, areaHa, ring: plot(at, areaHa, tilt),
});

export const SAMPLE_GARDENS: Garden[] = [
  garden('g1', 'Ruộng kênh Thầy Ký', 'Lê Văn Bảy', 'RICE', 6.5, [10.196, 105.512]),
  garden('g2', 'Ruộng Cờ Đỏ 2', 'Nguyễn Thị Hoa', 'RICE', 4.2, [10.121, 105.437], 0.9),
  garden('g3', 'Vườn sầu riêng Phong Điền', 'Trần Minh Quân', 'DURIAN', 1.8, [9.996, 105.662], 1.2),
  garden('g4', 'Ruộng Mỹ Trà', 'Phạm Văn Út', 'RICE', 5.1, [10.489, 105.639], 0.2),
  garden('g5', 'Vườn xoài Mỹ Xương', 'Đỗ Thị Lành', 'MANGO', 2.4, [10.459, 105.671], 0.7),
  garden('g6', 'Vườn xoài Tịnh Thới', 'Ngô Hoàng Nam', 'MANGO', 1.6, [10.418, 105.731], 0.5),
  garden('g7', 'Ruộng Hòa Bình Thạnh', 'Huỳnh Văn Lợi', 'RICE', 8, [10.405, 105.446], 0.3),
  garden('g8', 'Ruộng Mỹ Hòa Hưng', 'Cao Thị Tuyết', 'RICE', 3.7, [10.412, 105.427], 1),
  garden('g9', 'Ruộng Vĩnh Trạch', 'Dương Văn Đức', 'RICE', 7.3, [10.331, 105.352], 0.6),
  garden('g10', 'Vườn sầu riêng Tam Bình', 'Lâm Quốc Việt', 'DURIAN', 2.1, [10.058, 106.004], 0.8),
  garden('g11', 'Vườn sầu riêng Cái Mơn', 'Tô Ngọc Ánh', 'DURIAN', 1.2, [10.181, 106.186], 0.1),
  garden('g12', 'Ruộng Trần Văn Thời', 'Châu Văn Sang', 'RICE', 9.4, [9.081, 104.973], 0.5),
  garden('g13', 'Ruộng Mỹ Tú', 'Thạch Sơn', 'RICE', 5.6, [9.604, 105.973], 0.9),
  garden('g14', 'Ruộng Tân Hiệp', 'Mai Thị Nga', 'RICE', 6.1, [10.092, 105.287], 0.4),
  garden('g15', 'Vườn xoài Cồn Ấu', 'Bành Thế Vinh', 'MANGO', 1.1, [10.021, 105.796], 0.6),
];

const order = (n: number, gardenId: string, days: number, state: OpenOrderState, partner: string | null): UpcomingOrder => ({
  id: `o${n}`, code: `HD-${String(n).padStart(4, '0')}`, gardenId, flightDate: dayFromNow(days), state, partner,
});

export const SAMPLE_ORDERS: UpcomingOrder[] = [
  order(41, 'g1', 9, 'SCHEDULED', 'Nguyễn Hữu Tài'),
  order(42, 'g4', 8, 'SCHEDULED', 'Lê Thị Kim Loan'),
  order(43, 'g5', 16, 'AWAITING_DEPOSIT', 'Võ Thành Đạt'),
  order(44, 'g7', 12, 'SCHEDULED', 'Trần Văn Phúc'),
  order(45, 'g8', 13, 'PENDING_PARTNER', null),
  order(46, 'g8', 19, 'SCHEDULED', 'Trần Văn Phúc'),
  order(47, 'g9', 11, 'SCHEDULED', 'Đặng Minh Hiển'),
  order(48, 'g15', 8, 'AWAITING_DEPOSIT', 'HTX Tân Phước Hưng'),
  order(49, 'g10', 10, 'SCHEDULED', 'Phan Quốc Khánh'),
  order(50, 'g12', 14, 'PENDING_PARTNER', null),
];

const area = (partner: string, center: LatLng, radiusKm: number): ServiceArea => ({ partner, ring: circleRing(center, radiusKm) });

/** Khu vực phục vụ do đối tác tự khai (Partner.service_area). */
export const SAMPLE_SERVICE_AREAS: ServiceArea[] = [
  area('Nguyễn Hữu Tài', [10.13, 105.55], 25),
  area('HTX Tân Phước Hưng', [9.94, 105.74], 30),
  area('Trần Văn Phúc', [10.4, 105.38], 28),
  area('Lê Thị Kim Loan', [10.5, 105.66], 22),
  area('Võ Thành Đạt', [10.36, 105.78], 20),
  area('Phan Quốc Khánh', [10.1, 106.02], 26),
  area('Huỳnh Công Danh', [9.13, 105.08], 32),
];
