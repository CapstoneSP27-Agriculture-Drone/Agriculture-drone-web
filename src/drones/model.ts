/**
 * Kiểu dữ liệu và luật của module quản lý drone.
 * Tên trường theo DroneResponse của backend; cặp drone–cây theo FLOWS_SPEC §5 (DroneCropCapability).
 */

/** Trạng thái theo FLOWS_SPEC §6.2. Cặp drone–cây dùng chung bộ trạng thái này. */
export type DroneState = 'SUBMITTED' | 'APPROVED' | 'DOC_REJECTED' | 'INACTIVE';
export type LicenseClass = 'BASIC_UNDER_2KG' | 'EQUIPMENT_CONTROL';
export type CropType = 'RICE' | 'DURIAN' | 'MANGO';
export type AirframeLayout = 'quad-coaxial' | 'quad' | 'hexa';

export interface CropCapability {
  cropType: CropType;
  swathWidthM: number;
  productivityHaPerHour: number;
  state: DroneState;
  reviewNote: string | null;
}

export interface Review {
  id: string;
  stars: number;
  customer: string;
  cropType: CropType;
  comment: string;
  createdAt: string;
}

export interface Drone {
  id: string;
  brand: string;
  modelName: string;
  layout: AirframeLayout;
  serialNumber: string;
  registrationNo: string;
  registrationExpiryDate: string;
  maxTakeoffWeightKg: number;
  tankCapacityL: number;
  stateLabel: DroneState;
  reviewNote: string | null;
  createdAt: string;
  completedOrders: number;
  crops: CropCapability[];
  /** Số lượt đánh giá theo số sao, từ 5 sao xuống 1 sao. */
  starCounts: [number, number, number, number, number];
  latestReviews: Review[];
  partner: {
    displayName: string;
    contactPhone: string;
    province: string;
    licenseClass: LicenseClass;
    licenseExpiryDate: string;
  };
}

export const STATE_LABEL: Record<DroneState, string> = {
  SUBMITTED: 'Chờ duyệt',
  APPROVED: 'Đang hoạt động',
  DOC_REJECTED: 'Bị từ chối',
  INACTIVE: 'Ngừng hoạt động',
};

export const CROP_LABEL: Record<CropType, string> = {
  RICE: 'Lúa',
  DURIAN: 'Sầu riêng',
  MANGO: 'Xoài',
};

export const LICENSE_LABEL: Record<LicenseClass, string> = {
  BASIC_UNDER_2KG: 'Dưới 2 kg',
  EQUIPMENT_CONTROL: 'Điều khiển bằng thiết bị',
};

/** DOC_EXPIRY_REMIND_DAYS, FLOWS_SPEC §4. */
export const EXPIRY_REMIND_DAYS = 30;
const EQUIPMENT_LICENSE_FROM_KG = 2;
const DAY_MS = 86_400_000;

/** Ngày hôm nay theo giờ Việt Nam, dạng yyyy-mm-dd. */
export function todayInVietnam(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now);
}

export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(date) - Date.parse(today)) / DAY_MS);
}

export function isExpiringSoon(drone: Drone, today: string): boolean {
  const days = daysUntil(drone.registrationExpiryDate, today);
  return days >= 0 && days <= EXPIRY_REMIND_DAYS;
}

export function reviewCount(drone: Drone): number {
  return drone.starCounts.reduce((sum, n) => sum + n, 0);
}

export function averageStars(drone: Drone): number | null {
  const total = reviewCount(drone);
  if (total === 0) return null;
  return drone.starCounts.reduce((sum, n, i) => sum + n * (5 - i), 0) / total;
}

/** Lý do chưa duyệt được drone (FLOWS_SPEC §7.7 bước 4). Mảng rỗng nghĩa là duyệt được. */
export function approvalBlockers(drone: Drone, today: string): string[] {
  const blockers: string[] = [];
  if (daysUntil(drone.registrationExpiryDate, today) < 0) {
    blockers.push('Giấy đăng ký drone đã hết hạn.');
  }
  if (daysUntil(drone.partner.licenseExpiryDate, today) < 0) {
    blockers.push('Giấy phép điều khiển của đối tác đã hết hạn.');
  }
  if (
    drone.maxTakeoffWeightKg >= EQUIPMENT_LICENSE_FROM_KG &&
    drone.partner.licenseClass !== 'EQUIPMENT_CONTROL'
  ) {
    blockers.push('Drone từ 2 kg cần giấy phép hạng điều khiển bằng thiết bị.');
  }
  return blockers;
}

/** Drone đang hoạt động nhưng đối tác vừa khai thêm cây, cây đó cần duyệt riêng. */
export function hasNewCropToReview(drone: Drone): boolean {
  return drone.stateLabel === 'APPROVED' && drone.crops.some((c) => c.state === 'SUBMITTED');
}

export type DroneFilter = 'ALL' | DroneState | 'NEW_CROP' | 'EXPIRING';
export type DroneSort = 'review-first' | 'rating-desc' | 'rating-asc' | 'expiry';

export interface DroneQuery {
  filter: DroneFilter;
  crop: CropType | 'ALL';
  search: string;
  sort: DroneSort;
}

export function matchesFilter(drone: Drone, filter: DroneFilter, today: string): boolean {
  switch (filter) {
    case 'ALL':
      return true;
    case 'NEW_CROP':
      return hasNewCropToReview(drone);
    case 'EXPIRING':
      return isExpiringSoon(drone, today);
    default:
      return drone.stateLabel === filter;
  }
}

/** Bỏ dấu để gõ "can tho" vẫn tìm ra "Cần Thơ". */
export function plain(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}

const REVIEW_ORDER: Record<DroneState, number> = {
  SUBMITTED: 0,
  APPROVED: 2,
  DOC_REJECTED: 3,
  INACTIVE: 4,
};

function reviewRank(drone: Drone): number {
  return hasNewCropToReview(drone) ? 1 : REVIEW_ORDER[drone.stateLabel];
}

export function queryDrones(drones: Drone[], query: DroneQuery, today: string): Drone[] {
  const words = plain(query.search).split(/\s+/).filter(Boolean);
  const found = drones.filter((d) => {
    if (!matchesFilter(d, query.filter, today)) return false;
    if (query.crop !== 'ALL' && !d.crops.some((c) => c.cropType === query.crop)) return false;
    const text = plain(
      `${d.brand} ${d.modelName} ${d.serialNumber} ${d.registrationNo} ${d.partner.displayName} ${d.partner.province}`,
    );
    return words.every((word) => text.includes(word));
  });

  return found.sort((a, b) => {
    switch (query.sort) {
      case 'rating-desc':
        return (averageStars(b) ?? -1) - (averageStars(a) ?? -1);
      case 'rating-asc':
        // Drone chưa có đánh giá luôn nằm cuối, không tính là điểm thấp.
        return (averageStars(a) ?? 6) - (averageStars(b) ?? 6);
      case 'expiry':
        return a.registrationExpiryDate.localeCompare(b.registrationExpiryDate);
      default:
        // Cùng nhóm thì hồ sơ gửi trước được xem trước.
        return reviewRank(a) - reviewRank(b) || a.createdAt.localeCompare(b.createdAt);
    }
  });
}

/** Duyệt drone cùng các cây đang chờ của nó. */
export function approveDrone(drone: Drone): Drone {
  return {
    ...drone,
    stateLabel: 'APPROVED',
    reviewNote: null,
    crops: drone.crops.map((c) => (c.state === 'SUBMITTED' ? { ...c, state: 'APPROVED' } : c)),
  };
}

export function rejectDrone(drone: Drone, reason: string): Drone {
  return { ...drone, stateLabel: 'DOC_REJECTED', reviewNote: reason };
}

export function reviewCrop(drone: Drone, cropType: CropType, rejectReason: string | null): Drone {
  return {
    ...drone,
    crops: drone.crops.map((c) =>
      c.cropType === cropType
        ? { ...c, state: rejectReason ? 'DOC_REJECTED' : 'APPROVED', reviewNote: rejectReason }
        : c,
    ),
  };
}

export function formatDate(date: string): string {
  const [y, m, d] = date.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function formatNumber(value: number, digits = 1): string {
  return value.toLocaleString('vi-VN', { maximumFractionDigits: digits });
}
