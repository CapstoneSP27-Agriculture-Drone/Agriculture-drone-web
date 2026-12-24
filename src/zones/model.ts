/**
 * Kiểu dữ liệu và luật của module quản lý khu vực bay.
 * Vùng cấm theo FLOWS_SPEC §5 (NoFlyZone); kiểm tra vùng cấm theo §7.1 bước 3 và §7.2 bước 1.
 */
import { plain, type CropType } from '../drones/model';

/** [vĩ độ, kinh độ] như Leaflet. GeoJSON của backend ghi ngược lại: [kinh độ, vĩ độ]. */
export type LatLng = [number, number];

export interface NoFlyZone {
  id: string;
  name: string;
  /** Đa giác, không lặp lại đỉnh đầu ở cuối. */
  ring: LatLng[];
  validFrom: string;
  /** null = vĩnh viễn. */
  validTo: string | null;
}

export interface Garden {
  id: string;
  name: string;
  owner: string;
  cropType: CropType;
  areaHa: number;
  ring: LatLng[];
}

/** Các trạng thái hợp đồng chưa bay (FLOWS_SPEC §6.3), tức là còn có thể vướng vùng cấm. */
export type OpenOrderState = 'PENDING_PARTNER' | 'AWAITING_DEPOSIT' | 'SCHEDULED';

export interface UpcomingOrder {
  id: string;
  code: string;
  gardenId: string;
  flightDate: string;
  state: OpenOrderState;
  /** null khi chưa có đối tác nhận. */
  partner: string | null;
}

export interface ServiceArea {
  partner: string;
  ring: LatLng[];
}

export type ZoneState = 'ACTIVE' | 'UPCOMING' | 'ENDED';

export const ZONE_STATE_LABEL: Record<ZoneState, string> = {
  ACTIVE: 'Đang cấm',
  UPCOMING: 'Sắp cấm',
  ENDED: 'Đã hết hạn',
};

export const ORDER_STATE_LABEL: Record<OpenOrderState, string> = {
  PENDING_PARTNER: 'Đang tìm đối tác',
  AWAITING_DEPOSIT: 'Chờ đặt cọc',
  SCHEDULED: 'Đã lên lịch',
};

/* Thời hạn */

/** Tính cả ngày đầu và ngày cuối. */
export function isActiveOn(zone: Pick<NoFlyZone, 'validFrom' | 'validTo'>, date: string): boolean {
  return zone.validFrom <= date && (zone.validTo === null || date <= zone.validTo);
}

export function zoneState(zone: NoFlyZone, today: string): ZoneState {
  if (isActiveOn(zone, today)) return 'ACTIVE';
  return zone.validFrom > today ? 'UPCOMING' : 'ENDED';
}

/* Hình học. Vùng chỉ rộng vài chục km nên coi mặt đất là phẳng. */

const KM_PER_DEGREE = 111.32;
const kmPerLngDegree = (lat: number) => KM_PER_DEGREE * Math.cos((lat * Math.PI) / 180);

/** > 0: c nằm một bên của ab, < 0: bên kia, 0: thẳng hàng. */
function side(a: LatLng, b: LatLng, c: LatLng): number {
  return Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
}

function within(a: LatLng, b: LatLng, p: LatLng): boolean {
  return (
    Math.min(a[0], b[0]) <= p[0] && p[0] <= Math.max(a[0], b[0]) &&
    Math.min(a[1], b[1]) <= p[1] && p[1] <= Math.max(a[1], b[1])
  );
}

/** Chạm nhau cũng tính là cắt, giống ST_Intersects của PostGIS. */
function segmentsMeet(a: LatLng, b: LatLng, c: LatLng, d: LatLng): boolean {
  const s1 = side(a, b, c);
  const s2 = side(a, b, d);
  const s3 = side(c, d, a);
  const s4 = side(c, d, b);
  if (s1 !== s2 && s3 !== s4) return true;
  return (
    (s1 === 0 && within(a, b, c)) || (s2 === 0 && within(a, b, d)) ||
    (s3 === 0 && within(c, d, a)) || (s4 === 0 && within(c, d, b))
  );
}

const edges = (ring: LatLng[]) => ring.map((p, i): [LatLng, LatLng] => [p, ring[(i + 1) % ring.length]!]);

function contains(ring: LatLng[], p: LatLng): boolean {
  let inside = false;
  for (const [a, b] of edges(ring)) {
    if (a[0] > p[0] !== b[0] > p[0] && p[1] < ((b[1] - a[1]) * (p[0] - a[0])) / (b[0] - a[0]) + a[1]) {
      inside = !inside;
    }
  }
  return inside;
}

export function ringsIntersect(a: LatLng[], b: LatLng[]): boolean {
  if (a.length < 3 || b.length < 3) return false;
  if (contains(a, b[0]!) || contains(b, a[0]!)) return true;
  return edges(a).some(([p, q]) => edges(b).some(([r, s]) => segmentsMeet(p, q, r, s)));
}

/** Đường ranh tự cắt chính nó, như hình số 8. */
export function isSelfCrossing(ring: LatLng[]): boolean {
  const all = edges(ring);
  return all.some(([a, b], i) =>
    all.some(([c, d], j) => {
      const neighbours = j <= i + 1 || (i === 0 && j === all.length - 1);
      return !neighbours && segmentsMeet(a, b, c, d);
    }),
  );
}

export function areaKm2(ring: LatLng[]): number {
  if (ring.length < 3) return 0;
  const kx = kmPerLngDegree(ring[0]![0]);
  const twice = edges(ring).reduce((sum, [a, b]) => sum + a[1] * b[0] - b[1] * a[0], 0);
  return (Math.abs(twice) / 2) * kx * KM_PER_DEGREE;
}

export function circleRing(center: LatLng, radiusKm: number, points = 48): LatLng[] {
  const kx = kmPerLngDegree(center[0]);
  return Array.from({ length: points }, (_, i) => {
    const angle = (i / points) * 2 * Math.PI;
    return [center[0] + (Math.cos(angle) * radiusKm) / KM_PER_DEGREE, center[1] + (Math.sin(angle) * radiusKm) / kx];
  });
}

/** NoFlyZone chỉ lưu đa giác, nên khi sửa phải nhận lại đâu là vùng tròn để cho sửa bằng tâm và bán kính. */
export function asCircle(ring: LatLng[]): { center: LatLng; radiusKm: number } | null {
  if (ring.length < 24) return null;
  const mean = (axis: 0 | 1) => ring.reduce((sum, p) => sum + p[axis], 0) / ring.length;
  const center: LatLng = [mean(0), mean(1)];
  const kx = kmPerLngDegree(center[0]);
  const radii = ring.map((p) => Math.hypot((p[0] - center[0]) * KM_PER_DEGREE, (p[1] - center[1]) * kx));
  const radiusKm = radii.reduce((sum, r) => sum + r, 0) / radii.length;
  return radii.every((r) => Math.abs(r - radiusKm) < radiusKm * 0.01) ? { center, radiusKm } : null;
}

/* Ảnh hưởng của một vùng */

type ZoneShape = Pick<NoFlyZone, 'ring' | 'validFrom' | 'validTo'>;

export function gardensInside(ring: LatLng[], gardens: Garden[]): Garden[] {
  return gardens.filter((g) => ringsIntersect(ring, g.ring));
}

/** Hợp đồng chưa bay, có ngày bay rơi vào thời gian cấm và vườn giao với vùng. */
export function ordersBlocked(zone: ZoneShape, orders: UpcomingOrder[], gardens: Garden[], today: string): UpcomingOrder[] {
  const inside = new Set(gardensInside(zone.ring, gardens).map((g) => g.id));
  return orders
    .filter((o) => inside.has(o.gardenId) && o.flightDate >= today && isActiveOn(zone, o.flightDate))
    .sort((a, b) => a.flightDate.localeCompare(b.flightDate));
}

/* Danh sách */

export type ZoneFilter = 'ALL' | ZoneState;

const STATE_ORDER: Record<ZoneState, number> = { ACTIVE: 0, UPCOMING: 1, ENDED: 2 };

export function queryZones(zones: NoFlyZone[], filter: ZoneFilter, search: string, today: string): NoFlyZone[] {
  const words = plain(search).split(/\s+/).filter(Boolean);
  return zones
    .filter((z) => filter === 'ALL' || zoneState(z, today) === filter)
    .filter((z) => words.every((word) => plain(z.name).includes(word)))
    .sort((a, b) => {
      const byState = STATE_ORDER[zoneState(a, today)] - STATE_ORDER[zoneState(b, today)];
      return byState || a.validFrom.localeCompare(b.validFrom) || a.name.localeCompare(b.name, 'vi');
    });
}

/* Biểu mẫu thêm và sửa vùng */

export interface ZoneDraft {
  name: string;
  shape: 'polygon' | 'circle';
  ring: LatLng[];
  /** Đã khép kín ranh; trước đó mỗi lần bấm lên bản đồ là thêm một điểm. */
  closed: boolean;
  /** Giữ nguyên chữ người dùng gõ, kể cả khi chưa thành số. */
  lat: string;
  lng: string;
  radiusKm: string;
  validFrom: string;
  validTo: string;
  permanent: boolean;
}

export function newDraft(today: string): ZoneDraft {
  return {
    name: '', shape: 'polygon', ring: [], closed: false, lat: '', lng: '', radiusKm: '5',
    validFrom: today, validTo: '', permanent: false,
  };
}

export function draftFrom(zone: NoFlyZone): ZoneDraft {
  const circle = asCircle(zone.ring);
  return {
    name: zone.name,
    shape: circle ? 'circle' : 'polygon',
    ring: circle ? [] : zone.ring,
    closed: !circle,
    lat: circle ? circle.center[0].toFixed(5) : '',
    lng: circle ? circle.center[1].toFixed(5) : '',
    radiusKm: circle ? String(Number(circle.radiusKm.toFixed(2))) : '5',
    validFrom: zone.validFrom,
    validTo: zone.validTo ?? '',
    permanent: zone.validTo === null,
  };
}

/** Nhận cả dấu phẩy lẫn dấu chấm thập phân. */
function toNumber(text: string): number {
  return text.trim() === '' ? NaN : Number(text.trim().replace(',', '.'));
}

/** Khung bao đất liền Việt Nam, đủ để bắt lỗi gõ nhầm hoặc đảo vĩ độ với kinh độ. */
export function draftCenter(draft: ZoneDraft): LatLng | null {
  const lat = toNumber(draft.lat);
  const lng = toNumber(draft.lng);
  return lat >= 8 && lat <= 24 && lng >= 102 && lng <= 110 ? [lat, lng] : null;
}

export const MAX_RADIUS_KM = 50;

export function draftRing(draft: ZoneDraft): LatLng[] {
  if (draft.shape === 'polygon') return draft.ring;
  const center = draftCenter(draft);
  const radius = toNumber(draft.radiusKm);
  return center && radius > 0 && radius <= MAX_RADIUS_KM ? circleRing(center, radius) : [];
}

export type DraftErrors = Partial<Record<'name' | 'ring' | 'center' | 'radiusKm' | 'validFrom' | 'validTo', string>>;

export function draftErrors(draft: ZoneDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.name.trim()) errors.name = 'Nhập tên vùng để người khác nhận ra trong danh sách.';
  if (draft.shape === 'polygon') {
    if (draft.ring.length < 3) errors.ring = 'Bấm ít nhất 3 điểm trên bản đồ.';
    else if (!draft.closed) errors.ring = 'Ranh chưa khép kín. Bấm lại điểm đầu tiên hoặc nút Khép ranh.';
    else if (isSelfCrossing(draft.ring)) errors.ring = 'Đường ranh đang cắt chính nó. Kéo các điểm để gỡ chỗ cắt.';
  } else {
    if (!draftCenter(draft)) errors.center = 'Bấm lên bản đồ để đặt tâm, hoặc nhập vĩ độ 8–24 và kinh độ 102–110.';
    const radius = toNumber(draft.radiusKm);
    if (!(radius > 0 && radius <= MAX_RADIUS_KM)) errors.radiusKm = `Bán kính phải lớn hơn 0 và không quá ${MAX_RADIUS_KM} km.`;
  }
  if (!draft.validFrom) errors.validFrom = 'Chọn ngày bắt đầu cấm.';
  if (!draft.permanent) {
    if (!draft.validTo) errors.validTo = 'Chọn ngày kết thúc, hoặc đánh dấu cấm vĩnh viễn.';
    else if (draft.validTo < draft.validFrom) errors.validTo = 'Ngày kết thúc phải từ ngày bắt đầu trở đi.';
  }
  return errors;
}

/** Chỉ gọi khi draftErrors rỗng. */
export function zoneFrom(draft: ZoneDraft, id: string): NoFlyZone {
  return {
    id,
    name: draft.name.trim(),
    ring: draftRing(draft),
    validFrom: draft.validFrom,
    validTo: draft.permanent ? null : draft.validTo,
  };
}
