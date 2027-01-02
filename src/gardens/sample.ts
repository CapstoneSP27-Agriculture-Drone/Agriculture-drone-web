/** DỮ LIỆU MẪU: vườn, ranh, ảnh và người đều là bịa. */
import { LIVE } from '../api/config';
import { CROP_LABEL, type CropType } from '../drones/model';
import { CUSTOMERS } from '../users/customers';
import type { LatLng } from '../zones/model';
import type { Garden, GardenState } from './model';

/** Thửa chữ nhật nghiêng, đúng diện tích đã đo. */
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

interface Extra {
  tilt?: number;
  /** Bỏ trống thì khai đúng số đo. */
  declared?: number;
  hard?: boolean;
  state?: GardenState;
  note?: string;
  /** Gửi cách đây bao nhiêu giờ. */
  sentHoursAgo?: number;
  /** Số ảnh trong ranh và ngoài ranh. */
  photos?: [inside: number, outside: number];
}

function garden(n: number, name: string, owner: keyof typeof CUSTOMERS, cropType: CropType, areaHa: number, at: LatLng, address: string, extra: Extra = {}): Garden {
  const customer = CUSTOMERS[owner];
  const ring = plot(at, areaHa, extra.tilt ?? 0.4);
  const sent = Date.now() - (extra.sentHoursAgo ?? 24 * (40 + n * 9)) * 3_600_000;
  const [inside, outside] = extra.photos ?? [3, 0];
  return {
    id: `g${n}`,
    name,
    customerId: customer.id,
    owner: customer.name,
    ownerPhone: customer.phone,
    cropType,
    cropName: CROP_LABEL[cropType],
    areaHa,
    declaredAreaHa: extra.declared ?? areaHa,
    difficultTerrain: extra.hard ?? false,
    obstacles: extra.hard ? ['POWER_LINE', 'TREE'] : [],
    obstacleNote: null,
    address,
    ring,
    state: extra.state ?? 'APPROVED',
    reviewNote: extra.note ?? null,
    submittedAt: new Date(sent).toISOString(),
    photos: Array.from({ length: inside + outside }, (_, i) => {
      // Trong ranh: từ tâm đi gần nửa đường tới một góc. Ngoài ranh: đi quá góc đó.
      const corner = ring[i % 4]!;
      const reach = i < inside ? 0.55 : 1.9;
      return {
        id: `g${n}-a${i + 1}`,
        // Chạy với backend thì không có ảnh mẫu để tải.
        fileKey: LIVE ? null : 'mau',
        at: [at[0] + (corner[0] - at[0]) * reach, at[1] + (corner[1] - at[1]) * reach],
        inside: i < inside,
        takenAt: new Date(sent - (inside + outside - i) * 240_000).toISOString(),
      };
    }),
  };
}

export const SAMPLE_GARDENS: Garden[] = [
  garden(1, 'Ruộng kênh Thầy Ký', 'bay', 'RICE', 6.5, [10.196, 105.512], 'Thạnh Quới, Cần Thơ'),
  garden(2, 'Ruộng Cờ Đỏ 2', 'hoa', 'RICE', 4.2, [10.121, 105.437], 'Cờ Đỏ, Cần Thơ', { tilt: 0.9, declared: 4 }),
  garden(3, 'Vườn sầu riêng Phong Điền', 'quan', 'DURIAN', 1.8, [9.996, 105.662], 'Phong Điền, Cần Thơ', { tilt: 1.2, hard: true }),
  garden(4, 'Ruộng Mỹ Trà', 'ut', 'RICE', 5.1, [10.489, 105.639], 'Mỹ Trà, Đồng Tháp', { tilt: 0.2, declared: 5 }),
  garden(5, 'Vườn xoài Mỹ Xương', 'lanh', 'MANGO', 2.4, [10.459, 105.671], 'Mỹ Xương, Đồng Tháp', { tilt: 0.7 }),
  garden(6, 'Vườn xoài Tịnh Thới', 'nam', 'MANGO', 1.6, [10.418, 105.731], 'Tịnh Thới, Đồng Tháp', { tilt: 0.5, declared: 1.5 }),
  garden(7, 'Ruộng Hòa Bình Thạnh', 'loi', 'RICE', 8, [10.405, 105.446], 'Hòa Bình Thạnh, An Giang', { tilt: 0.3 }),
  garden(8, 'Ruộng Mỹ Hòa Hưng', 'tuyet', 'RICE', 3.7, [10.412, 105.427], 'Mỹ Hòa Hưng, An Giang', { tilt: 1 }),
  garden(9, 'Ruộng Vĩnh Trạch', 'duc', 'RICE', 7.3, [10.331, 105.352], 'Vĩnh Trạch, An Giang', { tilt: 0.6, declared: 7 }),
  garden(10, 'Vườn sầu riêng Tam Bình', 'viet', 'DURIAN', 2.1, [10.058, 106.004], 'Tam Bình, Vĩnh Long', { tilt: 0.8, hard: true }),
  garden(11, 'Vườn sầu riêng Cái Mơn', 'anh', 'DURIAN', 1.2, [10.181, 106.186], 'Cái Mơn, Vĩnh Long', { tilt: 0.1 }),
  garden(12, 'Ruộng Trần Văn Thời', 'sang', 'RICE', 9.4, [9.081, 104.973], 'Trần Văn Thời, Cà Mau', { tilt: 0.5 }),
  garden(13, 'Ruộng Mỹ Tú', 'son', 'RICE', 5.6, [9.604, 105.973], 'Mỹ Tú, Cần Thơ', { tilt: 0.9 }),
  garden(14, 'Ruộng Tân Hiệp', 'nga', 'RICE', 6.1, [10.092, 105.287], 'Tân Hiệp, An Giang'),
  garden(15, 'Vườn xoài Cồn Ấu', 'vinh', 'MANGO', 1.1, [10.021, 105.796], 'Cồn Ấu, Cần Thơ', { tilt: 0.6 }),

  garden(16, 'Ruộng Thới Lai', 'bay', 'RICE', 3.2, [10.062, 105.548], 'Thới Lai, Cần Thơ', { state: 'PENDING_REVIEW', sentHoursAgo: 52, declared: 3.1 }),
  garden(17, 'Ruộng Láng Biển', 'ut', 'RICE', 3.4, [10.552, 105.812], 'Láng Biển, Đồng Tháp', { state: 'PENDING_REVIEW', sentHoursAgo: 30, declared: 5, tilt: 0.7 }),
  garden(18, 'Vườn xoài Bình Hàng Tây', 'nam', 'MANGO', 1.9, [10.391, 105.788], 'Bình Hàng Tây, Đồng Tháp', { state: 'PENDING_REVIEW', sentHoursAgo: 21, photos: [1, 2], tilt: 1.1 }),
  garden(19, 'Ruộng Thới An', 'hoa', 'RICE', 2.7, [10.128, 105.682], 'Thới An, Cần Thơ', { state: 'PENDING_REVIEW', sentHoursAgo: 9, tilt: 0.2 }),
  garden(20, 'Ruộng Mỹ Thới', 'duc', 'RICE', 4.8, [10.352, 105.492], 'Mỹ Thới, An Giang', { state: 'PENDING_REVIEW', sentHoursAgo: 4, declared: 4.5, tilt: 1 }),
  garden(21, 'Vườn sầu riêng Trà Ôn', 'viet', 'DURIAN', 1.4, [9.982, 105.951], 'Trà Ôn, Vĩnh Long', { state: 'REJECTED', sentHoursAgo: 120, photos: [2, 1], note: 'Ranh vẽ trùm cả nhà và đường đi. Vẽ lại sát hàng cây rồi gửi lại.' }),
  garden(22, 'Ruộng An Biên', 'nga', 'RICE', 5.9, [9.842, 105.071], 'An Biên, An Giang', { state: 'REJECTED', sentHoursAgo: 200, declared: 9, note: 'Khai 9 ha nhưng ranh chỉ 5,9 ha. Kiểm tra lại ranh hoặc diện tích.' }),
];
