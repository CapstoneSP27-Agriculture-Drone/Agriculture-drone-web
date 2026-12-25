/**
 * DỮ LIỆU MẪU để dựng giao diện. Người, số điện thoại, số giấy tờ và đánh giá đều là bịa.
 * Ngày tính lùi/tới từ hôm nay để các trường hợp "sắp hết hạn", "đã hết hạn" luôn đúng.
 */
import { todayInVietnam, type AirframeLayout, type CropCapability, type CropType, type Drone, type DroneState, type Review } from './model';

export const dayFromNow = (n: number) => todayInVietnam(new Date(Date.now() + n * 86_400_000));

const MODELS = {
  T50: { brand: 'DJI', modelName: 'Agras T50', layout: 'quad-coaxial', maxTakeoffWeightKg: 92, tankCapacityL: 40 },
  T40: { brand: 'DJI', modelName: 'Agras T40', layout: 'quad-coaxial', maxTakeoffWeightKg: 90, tankCapacityL: 40 },
  T30: { brand: 'DJI', modelName: 'Agras T30', layout: 'hexa', maxTakeoffWeightKg: 66.5, tankCapacityL: 30 },
  T25: { brand: 'DJI', modelName: 'Agras T25', layout: 'quad-coaxial', maxTakeoffWeightKg: 52, tankCapacityL: 20 },
  P100: { brand: 'XAG', modelName: 'P100 Pro', layout: 'quad', maxTakeoffWeightKg: 88, tankCapacityL: 50 },
  P40: { brand: 'XAG', modelName: 'P40', layout: 'quad', maxTakeoffWeightKg: 48, tankCapacityL: 20 },
} satisfies Record<string, Pick<Drone, 'brand' | 'modelName' | 'maxTakeoffWeightKg' | 'tankCapacityL'> & { layout: AirframeLayout }>;

const partner = (
  id: string,
  displayName: string,
  province: string,
  phoneTail: string,
  licenseDays = 420,
  licenseClass: Drone['partner']['licenseClass'] = 'EQUIPMENT_CONTROL',
): Drone['partner'] => ({
  id: `dt-${id}`,
  displayName,
  province,
  contactPhone: `0900 000 ${phoneTail}`,
  licenseClass,
  licenseExpiryDate: dayFromNow(licenseDays),
});

const PARTNERS = {
  tai: partner('tai', 'Nguyễn Hữu Tài', 'Cần Thơ', '101'),
  phuc: partner('phuc', 'Trần Văn Phúc', 'An Giang', '102', 230),
  loan: partner('loan', 'Lê Thị Kim Loan', 'Đồng Tháp', '103', 610),
  khanh: partner('khanh', 'Phan Quốc Khánh', 'Vĩnh Long', '104', 88),
  danh: partner('danh', 'Huỳnh Công Danh', 'Cà Mau', '105', 340),
  htx: partner('htx', 'HTX Tân Phước Hưng', 'Cần Thơ', '106', 505),
  dat: partner('dat', 'Võ Thành Đạt', 'Đồng Tháp', '107', 190),
  hien: partner('hien', 'Đặng Minh Hiển', 'An Giang', '108', 365, 'BASIC_UNDER_2KG'),
  son: partner('son', 'Bùi Ngọc Sơn', 'Vĩnh Long', '109', 275),
};

const crop = (
  cropType: CropType,
  swathWidthM: number,
  productivityHaPerHour: number,
  state: DroneState = 'APPROVED',
  reviewNote: string | null = null,
): CropCapability => ({ cropType, swathWidthM, productivityHaPerHour, state, reviewNote });

const review = (stars: number, customer: string, cropType: CropType, daysAgo: number, comment: string): Review => ({
  id: `${customer}-${daysAgo}`,
  stars,
  customer,
  cropType,
  comment,
  createdAt: dayFromNow(-daysAgo),
});

interface Entry {
  model: keyof typeof MODELS;
  owner: keyof typeof PARTNERS;
  state?: DroneState;
  note?: string;
  /** Số ngày còn lại của giấy đăng ký. */
  expiry: number;
  /** Gửi hồ sơ cách đây bao nhiêu ngày. */
  sent: number;
  orders?: number;
  stars?: Drone['starCounts'];
  crops: CropCapability[];
  reviews?: Review[];
}

const ENTRIES: Entry[] = [
  { model: 'T50', owner: 'tai', expiry: 402, sent: 210, orders: 64, stars: [41, 9, 2, 1, 0],
    crops: [crop('RICE', 9, 8.5), crop('MANGO', 6, 1.6)],
    reviews: [
      review(5, 'Anh Tám Lộc', 'RICE', 3, 'Phun đều, bờ ruộng không sót. Xong 4 ha trước 8 giờ sáng.'),
      review(5, 'Chị Hạnh', 'MANGO', 9, 'Bay sát tán xoài, không gãy cành.'),
      review(3, 'Anh Bảy', 'RICE', 16, 'Đến trễ gần một tiếng, phun thì ổn.'),
    ] },
  { model: 'T40', owner: 'tai', expiry: 21, sent: 320, orders: 88, stars: [52, 17, 5, 2, 1],
    crops: [crop('RICE', 9, 8), crop('DURIAN', 5, 0.8)],
    reviews: [
      review(4, 'Chú Út Hiền', 'RICE', 2, 'Làm nhanh, có báo trước khi tới.'),
      review(5, 'Anh Khoa', 'DURIAN', 12, 'Bay chậm, thuốc ướt tới mặt dưới lá.'),
    ] },
  { model: 'P100', owner: 'htx', expiry: 268, sent: 180, orders: 71, stars: [48, 8, 1, 0, 0],
    crops: [crop('RICE', 8, 9), crop('MANGO', 5.5, 1.5, 'SUBMITTED')],
    reviews: [review(5, 'Chị Mười', 'RICE', 1, 'Hai máy thay phiên nên không phải chờ sạc.')] },
  { model: 'P100', owner: 'htx', expiry: 268, sent: 180, orders: 59, stars: [33, 12, 3, 0, 0],
    crops: [crop('RICE', 8, 9)],
    reviews: [review(4, 'Anh Sáu Dân', 'RICE', 6, 'Góc ruộng phía kênh còn hơi mỏng.')] },
  { model: 'T30', owner: 'htx', expiry: 14, sent: 410, orders: 103, stars: [45, 28, 11, 4, 2],
    crops: [crop('RICE', 7, 6.5)],
    reviews: [
      review(2, 'Anh Lực', 'RICE', 4, 'Máy dừng giữa chừng vì hết pin dự phòng, phải hẹn lại buổi chiều.'),
      review(4, 'Cô Ba Thu', 'RICE', 10, 'Ổn so với giá.'),
    ] },
  { model: 'T40', owner: 'phuc', expiry: 155, sent: 260, orders: 47, stars: [29, 10, 2, 0, 0],
    crops: [crop('RICE', 9, 8)],
    reviews: [review(5, 'Chú Năm', 'RICE', 5, 'Gửi ảnh nhật ký bay đầy đủ.')] },
  { model: 'T25', owner: 'phuc', expiry: 330, sent: 2, state: 'SUBMITTED',
    crops: [crop('RICE', 6, 5, 'SUBMITTED'), crop('MANGO', 4.5, 1.1, 'SUBMITTED')] },
  { model: 'T50', owner: 'loan', expiry: 290, sent: 150, orders: 38, stars: [30, 4, 0, 0, 0],
    crops: [crop('MANGO', 6, 1.7), crop('DURIAN', 5, 0.9)],
    reviews: [
      review(5, 'Anh Thịnh', 'MANGO', 7, 'Vườn 1,2 ha xong trong buổi sáng.'),
      review(5, 'Chị Diễm', 'DURIAN', 15, 'Hỏi kỹ loại thuốc trước khi pha.'),
    ] },
  { model: 'P40', owner: 'loan', expiry: 96, sent: 240, orders: 26, stars: [11, 9, 3, 1, 0],
    crops: [crop('MANGO', 4.5, 1)],
    reviews: [review(3, 'Anh Tính', 'MANGO', 11, 'Hàng cây sát nhà chưa tới.')] },
  { model: 'T40', owner: 'khanh', expiry: 512, sent: 4, state: 'SUBMITTED',
    crops: [crop('RICE', 9, 7.5, 'SUBMITTED'), crop('DURIAN', 5, 0.8, 'SUBMITTED')] },
  { model: 'T30', owner: 'khanh', expiry: 77, sent: 300, orders: 35, stars: [14, 11, 5, 3, 1],
    crops: [crop('DURIAN', 4.5, 0.6)],
    reviews: [review(4, 'Chú Tư Lành', 'DURIAN', 8, 'Vườn khó bay mà vẫn làm được.')] },
  { model: 'P100', owner: 'danh', expiry: 188, sent: 120, orders: 22, stars: [13, 5, 1, 0, 0],
    crops: [crop('RICE', 8, 8.5)],
    reviews: [review(5, 'Anh Đủ', 'RICE', 13, 'Đi xa mà vẫn đúng giờ.')] },
  { model: 'T25', owner: 'danh', expiry: -9, sent: 380, orders: 31, stars: [12, 10, 4, 1, 0], state: 'INACTIVE',
    note: 'Giấy đăng ký hết hạn, hệ thống tự ngừng.',
    crops: [crop('RICE', 6, 4.5)],
    reviews: [review(4, 'Chị Nga', 'RICE', 29, 'Ruộng nhỏ nên làm rất gọn.')] },
  { model: 'P40', owner: 'dat', expiry: 240, sent: 6, state: 'SUBMITTED',
    crops: [crop('MANGO', 4.5, 1, 'SUBMITTED')] },
  { model: 'T40', owner: 'dat', expiry: 207, sent: 170, orders: 41, stars: [20, 13, 4, 1, 0],
    crops: [crop('RICE', 9, 8), crop('MANGO', 6, 1.4)],
    reviews: [review(5, 'Anh Phát', 'RICE', 5, 'Giá đúng như hợp đồng, không phát sinh.')] },
  { model: 'T30', owner: 'dat', expiry: 61, sent: 19, state: 'DOC_REJECTED',
    note: 'Ảnh giấy đăng ký bị mờ, không đọc được số serial.',
    crops: [crop('RICE', 7, 6, 'SUBMITTED')] },
  { model: 'T25', owner: 'hien', expiry: 301, sent: 1, state: 'SUBMITTED',
    crops: [crop('RICE', 6, 4.8, 'SUBMITTED')] },
  { model: 'T50', owner: 'son', expiry: 356, sent: 95, orders: 17, stars: [12, 2, 1, 0, 0],
    crops: [crop('DURIAN', 5.5, 0.9), crop('MANGO', 6, 1.6), crop('RICE', 9, 8.5, 'DOC_REJECTED', 'Năng suất khai cao hơn mức tham khảo, cần nhật ký bay để đối chiếu.')],
    reviews: [review(5, 'Chị Trúc', 'DURIAN', 4, 'Phun kỹ từng cây, có quay lại châm thêm nước.')] },
  { model: 'P40', owner: 'son', expiry: -31, sent: 420, orders: 19, stars: [6, 7, 4, 2, 0], state: 'INACTIVE',
    note: 'Giấy đăng ký hết hạn, hệ thống tự ngừng.',
    crops: [crop('MANGO', 4.5, 0.9)] },
  { model: 'T40', owner: 'loan', expiry: 133, sent: 28, state: 'DOC_REJECTED',
    note: 'Số serial trên giấy không khớp với ảnh tem máy.',
    crops: [crop('DURIAN', 5, 0.8, 'SUBMITTED')] },
  { model: 'T25', owner: 'tai', expiry: 377, sent: 60, orders: 4,
    crops: [crop('MANGO', 4.5, 1.2), crop('DURIAN', 4, 0.6, 'SUBMITTED')] },
];

export const SAMPLE_DRONES: Drone[] = ENTRIES.map((e, i) => {
  const no = String(i + 1).padStart(3, '0');
  return {
    ...MODELS[e.model],
    id: `d${no}`,
    serialNumber: `MAU-${e.model}-${no}`,
    registrationNo: `DK-MAU-${no}`,
    registrationExpiryDate: dayFromNow(e.expiry),
    stateLabel: e.state ?? 'APPROVED',
    reviewNote: e.note ?? null,
    createdAt: dayFromNow(-e.sent),
    registrationDocKey: 'mau',
    imageUrl: null,
    swathWidthM: e.crops[0]!.swathWidthM,
    productivityHaPerHour: e.crops[0]!.productivityHaPerHour,
    completedOrders: e.orders ?? 0,
    crops: e.crops,
    starCounts: e.stars ?? [0, 0, 0, 0, 0],
    latestReviews: e.reviews ?? [],
    partner: PARTNERS[e.owner],
  };
});
