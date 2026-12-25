/**
 * DỮ LIỆU MẪU để dựng giao diện. Ranh, bán kính và thời hạn của mọi vùng cấm đều là bịa, kể cả vùng quanh
 * sân bay có thật: KHÔNG dùng để quyết định bay.
 * Ngày tính từ hôm nay để luôn có đủ vùng đang cấm, sắp cấm và đã hết hạn.
 */
import { dayFromNow } from '../drones/sample';
import { circleRing, type LatLng, type NoFlyZone, type ServiceArea } from './model';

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
