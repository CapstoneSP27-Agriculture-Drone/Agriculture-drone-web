/** Nơi duy nhất giao diện lấy và sửa dữ liệu vườn. Kết nối Backend /api/v1/admin/gardens khi LIVE = true. */
import { useEffect } from 'react';

import { getAll, write } from '../api/client';
import { LIVE } from '../api/config';
import { memoryStore } from '../app/memoryStore';
import type { CropType } from '../drones/model';
import type { LatLng } from '../zones/model';
import type { Garden, GardenPhoto, GardenState } from './model';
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

function toWebGarden(dto: BackendGarden): Garden | null {
  if (dto.status === 'DRAFT') return null;
  const photos: GardenPhoto[] = (dto.photos ?? []).map((p) => ({
    id: p.id,
    fileKey: p.storageKey,
    at: [p.lat, p.lng],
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
    difficultTerrain: Boolean(dto.difficultTerrain),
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
const gardensError = memoryStore<string | null>(null);
let loadingPromise: Promise<void> | null = null;

export const useGardensError = gardensError.use;

export async function refreshGardens(): Promise<void> {
  if (!LIVE) return;
  if (loadingPromise) return loadingPromise;
  loadingPromise = (async () => {
    try {
      gardensError.set(null);
      const list = await getAll<BackendGarden>('/admin/gardens');
      const mapped = list.map(toWebGarden).filter((g): g is Garden => g !== null);
      gardens.set(mapped);
    } catch (err) {
      gardensError.set(err instanceof Error ? err.message : 'Không tải được danh sách vườn.');
    } finally {
      loadingPromise = null;
    }
  })();
  return loadingPromise;
}

export function useGardens(): Garden[] {
  const items = gardens.use();
  useEffect(() => {
    if (LIVE) {
      void refreshGardens();
    }
  }, []);
  return items;
}

/** rejectReason null là duyệt. */
export async function reviewGarden(id: string, rejectReason: string | null) {
  if (!LIVE) {
    gardens.set(
      gardens.get().map((g) => (g.id === id ? { ...g, state: rejectReason === null ? 'APPROVED' : 'REJECTED', reviewNote: rejectReason } : g)),
    );
    return;
  }
  const updated = await write<BackendGarden>('POST', `/admin/gardens/${id}/review`, {
    decision: rejectReason === null ? 'APPROVED' : 'REJECTED',
    reason: rejectReason,
  });
  const mapped = toWebGarden(updated);
  if (mapped) {
    gardens.set(gardens.get().map((g) => (g.id === id ? mapped : g)));
  } else {
    await refreshGardens();
  }
}
