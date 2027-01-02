/** Kiểu dữ liệu và luật duyệt vườn, FLOWS_SPEC §5 (Garden, GardenPhoto), §6.1 và §7.1. */
import { CROP_LABEL, formatNumber, plain, type CropType } from '../drones/model';
import { isActiveOn, ringsIntersect, zoneState, type LatLng, type MapGarden, type NoFlyZone } from '../zones/model';

/** Vườn còn DRAFT chỉ khách thấy, web không nhận. */
export type GardenState = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export interface GardenPhoto {
  id: string;
  fileKey: string | null;
  at: LatLng;
  /** Backend đã tính, có chừa sai số GPS sát ranh. Không tự tính lại ở web kẻo lệch với app của khách. */
  inside: boolean;
  takenAt: string;
}

/** Cùng cách gọi với app của khách. */
export const OBSTACLE_LABEL = {
  POWER_LINE: 'Dây điện',
  TREE: 'Cây cao',
  WATER: 'Kênh mương',
  BUILDING: 'Sát nhà dân',
} as const;

export type Obstacle = keyof typeof OBSTACLE_LABEL;

/** areaHa là diện tích đo từ ranh (measured_area_ha), dùng để tính tiền. */
export interface Garden extends MapGarden {
  customerId: string;
  ownerPhone: string;
  /** Tên cây đúng như khách ghi. cropType chỉ là nhóm gần nhất cho những trang chưa nhận cây khác. */
  cropName: string;
  address: string;
  difficultTerrain: boolean;
  /** Vật cản khách chọn trong app. */
  obstacles: Obstacle[];
  /** Vật cản khách tự ghi thêm. */
  obstacleNote: string | null;
  declaredAreaHa: number;
  state: GardenState;
  reviewNote: string | null;
  submittedAt: string;
  photos: GardenPhoto[];
}

export const GARDEN_STATE_LABEL: Record<GardenState, string> = {
  PENDING_REVIEW: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Bị từ chối',
};

export interface GardenRules {
  areaTolerance: number;
  minGardenPhotos: number;
}

export const photosInside = (garden: Garden) => garden.photos.filter((p) => p.inside);

/** 0,3 nghĩa là khai nhiều hơn số đo 30%; số âm là khai ít hơn. */
export const areaGap = (garden: Garden) => (garden.declaredAreaHa - garden.areaHa) / garden.areaHa;

export const isAreaOff = (garden: Garden, rules: GardenRules) => Math.abs(areaGap(garden)) > rules.areaTolerance;

export const zonesOver = (garden: Garden, zones: NoFlyZone[], today: string) =>
  zones.filter((z) => zoneState(z, today) !== 'ENDED' && ringsIntersect(z.ring, garden.ring));

/** Lý do chưa duyệt được. Mảng rỗng nghĩa là duyệt được. Lệch diện tích chỉ cảnh báo, không chặn. */
export function gardenBlockers(garden: Garden, zones: NoFlyZone[], rules: GardenRules, today: string): string[] {
  const blockers = zonesOver(garden, zones, today)
    .filter((z) => isActiveOn(z, today))
    .map((z) => `Vườn chạm vùng đang cấm bay: ${z.name}.`);
  const inside = photosInside(garden).length;
  if (inside < rules.minGardenPhotos) {
    blockers.push(`Cần ít nhất ${rules.minGardenPhotos} ảnh chụp trong ranh, hiện có ${inside}.`);
  }
  return blockers;
}

export function areaGapText(garden: Garden): string {
  const gap = areaGap(garden);
  return `Khai ${gap > 0 ? 'nhiều' : 'ít'} hơn số đo ${formatNumber(Math.abs(gap) * 100, 0)}%`;
}

export const terrainText = (difficult: boolean) => (difficult ? 'địa hình khó' : 'địa hình bình thường');

export function obstacleText(garden: Garden): string {
  const named = garden.obstacles.map((o) => OBSTACLE_LABEL[o]);
  return [...named, garden.obstacleNote].filter(Boolean).join(', ') || 'Khách không ghi';
}

export type CropFilter = CropType | 'OTHER' | 'ALL';

/** Cây khách ghi thuộc loại nào trong bộ lọc; không nhận ra thì là cây khác. */
export function cropKind(cropName: string): Exclude<CropFilter, 'ALL'> {
  const name = ` ${plain(cropName)} `;
  const known = (Object.keys(CROP_LABEL) as CropType[]).find((type) => name.includes(` ${plain(CROP_LABEL[type])} `));
  return known ?? 'OTHER';
}

export type GardenFilter = 'ALL' | GardenState | 'AREA_OFF';

export function matchesGarden(garden: Garden, filter: GardenFilter, rules: GardenRules): boolean {
  if (filter === 'ALL') return true;
  return filter === 'AREA_OFF' ? isAreaOff(garden, rules) : garden.state === filter;
}

const STATE_ORDER: Record<GardenState, number> = { PENDING_REVIEW: 0, APPROVED: 1, REJECTED: 2 };

/** Chờ duyệt lên đầu, ai gửi trước xem trước; phần còn lại mới gửi lên trước. */
export function queryGardens(
  gardens: Garden[],
  query: { filter: GardenFilter; crop: CropFilter; text: string },
  rules: GardenRules,
): Garden[] {
  const words = plain(query.text).split(/\s+/).filter(Boolean);
  return gardens
    .filter((g) => matchesGarden(g, query.filter, rules) && (query.crop === 'ALL' || cropKind(g.cropName) === query.crop))
    .filter((g) => {
      const text = plain(`${g.name} ${g.owner} ${g.ownerPhone} ${g.ownerPhone.replaceAll(' ', '')} ${g.address}`);
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => {
      const byState = STATE_ORDER[a.state] - STATE_ORDER[b.state];
      if (byState) return byState;
      const byTime = a.submittedAt.localeCompare(b.submittedAt);
      return a.state === 'PENDING_REVIEW' ? byTime : -byTime;
    });
}
