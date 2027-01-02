/** Nơi duy nhất giao diện lấy và sửa dữ liệu vườn. Kết nối Backend /api/v1/admin/gardens khi LIVE = true. */
import { useEffect } from 'react';

import { ApiError, getAll, write } from '../api/client';
import { LIVE } from '../api/config';
import { memoryStore } from '../app/memoryStore';
import type { CropType } from '../drones/model';
import type { LatLng } from '../zones/model';
import type { Garden, GardenPhoto, GardenState, Obstacle } from './model';
import { SAMPLE_GARDENS } from './sample';

interface BackendGardenPhoto {
  id: string;
  storageKey: string;
  lat: number;
  lng: number;
  takenAt: string;
  insidePolygon: boolean;
}

interface BackendGarden {
  id: string;
  ownerId: string;
  ownerName: string | null;
  ownerPhone: string | null;
  name: string;
  cropGroup: string;
  cropType: string | null;
  declaredAreaHa: number | null;
  measuredAreaHa: number | null;
  difficultTerrain: boolean;
  obstacles: Obstacle[] | null;
  obstacleNote: string | null;
  province: string | null;
  addressText: string | null;
  polygonGeoJson: string;
  status: 'DRAFT' | GardenState;
  rejectionReason: string | null;
  photos: BackendGardenPhoto[];
  createdAt: string;
  updatedAt: string;
}

function parseRingFromGeoJson(raw: string): LatLng[] {
  try {
    const parsed = JSON.parse(raw) as { type?: string; coordinates?: number[][][] };
    const coords = parsed.coordinates?.[0];
    if (!Array.isArray(coords) || coords.length < 3) return [];
    const limit = coords.length > 1 ? coords.length - 1 : coords.length;
    const ring: LatLng[] = [];
    for (let i = 0; i < limit; i++) {
      const pt = coords[i];
      if (Array.isArray(pt) && pt.length >= 2) {
        ring.push([Number(pt[1]), Number(pt[0])]);
      }
    }
    return ring;
  } catch {
    return [];
  }
}

function mapCropType(cropType: string | null, cropGroup: string): CropType {
  const normalized = (cropType ?? '').toLowerCase();
  if (normalized.includes('sầu riêng') || normalized.includes('sau rieng') || normalized.includes('durian')) {
    return 'DURIAN';
  }
  if (normalized.includes('xoài') || normalized.includes('xoai') || normalized.includes('mango')) {
    return 'MANGO';
  }
  if (cropGroup === 'FRUIT_TREE') {
    return 'DURIAN';
  }
  return 'RICE';
}

const CROP_GROUP_LABEL: Record<string, string> = {
  RICE: 'Lúa',
  FRUIT_TREE: 'Cây ăn trái',
  INDUSTRIAL_CROP: 'Cây công nghiệp',
  VEGETABLE: 'Rau màu',
};

function toWebGarden(dto: BackendGarden): Garden | null {
  if (dto.status === 'DRAFT') return null;
  const photos: GardenPhoto[] = (dto.photos ?? []).map((p) => ({
    id: p.id,
    fileKey: p.storageKey,
    at: [p.lat, p.lng],
    inside: p.insidePolygon,
    takenAt: p.takenAt,
  }));
  const address = [dto.addressText, dto.province].filter(Boolean).join(', ');
  return {
    id: dto.id,
    customerId: dto.ownerId,
    name: dto.name,
    owner: dto.ownerName || 'Khách hàng',
    ownerPhone: dto.ownerPhone || '',
    address: address || 'Chưa cập nhật địa chỉ',
    cropType: mapCropType(dto.cropType, dto.cropGroup),
    cropName: dto.cropType?.trim() || CROP_GROUP_LABEL[dto.cropGroup] || 'Cây khác',
    difficultTerrain: Boolean(dto.difficultTerrain),
    obstacles: dto.obstacles ?? [],
    obstacleNote: dto.obstacleNote ?? null,
    declaredAreaHa: Number(dto.declaredAreaHa ?? 0),
    areaHa: Number(dto.measuredAreaHa ?? dto.declaredAreaHa ?? 0),
    ring: parseRingFromGeoJson(dto.polygonGeoJson),
    state: dto.status,
    reviewNote: dto.rejectionReason ?? null,
    submittedAt: dto.updatedAt || dto.createdAt,
    photos,
  };
}

const gardens = memoryStore<Garden[]>(LIVE ? [] : SAMPLE_GARDENS);
/** error là lỗi của lần tải gần nhất, null nếu lần đó tải được. */
const load = memoryStore<{ loaded: boolean; loading: boolean; error: unknown }>({ loaded: !LIVE, loading: false, error: null });
let loadingPromise: Promise<void> | null = null;
/** Tăng sau mỗi lần duyệt, để biết danh sách đang tải dở đã cũ. */
let reviews = 0;

export async function refreshGardens(): Promise<void> {
  if (!LIVE) return;
  if (loadingPromise) return loadingPromise;
  loadingPromise = (async () => {
    load.set({ ...load.get(), loading: true });
    try {
      let list: BackendGarden[];
      let before: number;
      do {
        before = reviews;
        list = await getAll<BackendGarden>('/admin/gardens');
      } while (before !== reviews);
      gardens.set(list.map(toWebGarden).filter((g): g is Garden => g !== null));
      load.set({ loaded: true, loading: false, error: null });
    } catch (error) {
      load.set({ ...load.get(), loading: false, error });
      throw error;
    } finally {
      loadingPromise = null;
    }
  })();
  return loadingPromise;
}

export function useGardens(): Garden[] {
  const items = gardens.use();
  useEffect(() => {
    if (!load.get().loaded) reloadGardens();
  }, []);
  return items;
}

/** Tải lại mà không cần chờ; lỗi nằm trong useGardenLoad. */
export function reloadGardens(): void {
  refreshGardens().catch(() => undefined);
}

/** Cho trang duyệt vườn: tải lại mỗi khi mở trang hoặc quay lại tab, để thấy vườn khách vừa gửi hay vừa rút. */
export function useGardenLoad() {
  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState === 'visible') reloadGardens();
    };
    reloadGardens();
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onReturn);
    return () => {
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onReturn);
    };
  }, []);
  return load.use();
}

/** Vườn đã được người khác duyệt, hoặc khách đã rút về. */
export const isNoLongerPending = (error: unknown) => error instanceof ApiError && error.code === 'GARDEN_NOT_PENDING';

export type GardenReview =
  | { decision: 'REJECTED'; reason: string }
  /** confirmedDifficultTerrain là địa hình chốt để tính giá; reason chỉ vào nhật ký, khách không thấy. */
  | { decision: 'APPROVED'; confirmedDifficultTerrain: boolean; reason: string | null };

export async function reviewGarden(id: string, review: GardenReview) {
  if (!LIVE) {
    const change =
      review.decision === 'APPROVED'
        ? { state: review.decision, reviewNote: null, difficultTerrain: review.confirmedDifficultTerrain }
        : { state: review.decision, reviewNote: review.reason };
    gardens.set(
      gardens.get().map((g) => (g.id === id ? { ...g, ...change } : g)),
    );
    return;
  }
  let updated: BackendGarden;
  try {
    updated = await write<BackendGarden>('POST', `/admin/gardens/${id}/review`, review);
  } finally {
    reviews++;
  }
  const mapped = toWebGarden(updated);
  if (mapped) {
    gardens.set(gardens.get().map((g) => (g.id === id ? mapped : g)));
  } else {
    await refreshGardens();
  }
}
