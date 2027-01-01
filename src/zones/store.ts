/**
 * Nơi duy nhất giao diện lấy và sửa dữ liệu khu vực cấm bay.
 * Kết nối Backend /api/v1/admin/no-fly-zones khi LIVE = true; giữ dữ liệu mẫu khi !LIVE.
 */
import { useEffect } from 'react';

import { del, get, write } from '../api/client';
import { LIVE } from '../api/config';
import { memoryStore } from '../app/memoryStore';
import type { LatLng, NoFlyZone } from './model';
import { SAMPLE_ZONES } from './sample';

export { SAMPLE_SERVICE_AREAS as SERVICE_AREAS } from './sample';

interface BackendNoFlyZone {
  id: string;
  name: string;
  description: string | null;
  geometryGeoJson: string;
  validFrom: string | null;
  validTo: string | null;
  active: boolean;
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

function ringToGeoJson(ring: LatLng[]): string {
  const closed = ring.map(([lat, lng]) => [Number(lng.toFixed(6)), Number(lat.toFixed(6))]);
  if (closed.length > 0) {
    closed.push([closed[0][0], closed[0][1]]);
  }
  return JSON.stringify({ type: 'Polygon', coordinates: [closed] });
}

function toWebZone(dto: BackendNoFlyZone): NoFlyZone {
  return {
    id: dto.id,
    name: dto.name,
    description: dto.description ?? null,
    ring: parseRingFromGeoJson(dto.geometryGeoJson),
    validFrom: dto.validFrom ?? '2026-01-01',
    validTo: dto.validTo ?? null,
  };
}

const zones = memoryStore<NoFlyZone[]>(LIVE ? [] : SAMPLE_ZONES);
const zonesError = memoryStore<string | null>(null);
let loadingPromise: Promise<void> | null = null;

export const useZonesError = zonesError.use;

export async function refreshZones(): Promise<void> {
  if (!LIVE) return;
  if (loadingPromise) return loadingPromise;
  loadingPromise = (async () => {
    try {
      zonesError.set(null);
      const list = await get<BackendNoFlyZone[]>('/admin/no-fly-zones');
      zones.set(list.filter((z) => z.active).map(toWebZone));
    } catch (err) {
      zonesError.set(err instanceof Error ? err.message : 'Không tải được danh sách vùng cấm bay.');
    } finally {
      loadingPromise = null;
    }
  })();
  return loadingPromise;
}

export function useZones(): NoFlyZone[] {
  const items = zones.use();
  useEffect(() => {
    if (LIVE) {
      void refreshZones();
    }
  }, []);
  return items;
}

/** Thêm mới, hoặc thay vùng đã có cùng id (giữ nguyên description khi sửa). */
export async function saveZone(zone: NoFlyZone) {
  const all = zones.get();
  const existing = all.find((z) => z.id === zone.id);
  const exists = Boolean(existing);
  if (!LIVE) {
    zones.set(exists ? all.map((z) => (z.id === zone.id ? { ...existing, ...zone } : z)) : [...all, zone]);
    return;
  }
  const payload = {
    name: zone.name,
    description: zone.description !== undefined ? zone.description : (existing?.description ?? null),
    geometryGeoJson: ringToGeoJson(zone.ring),
    validFrom: zone.validFrom || null,
    validTo: zone.validTo || null,
    active: true,
  };
  const saved = exists
    ? await write<BackendNoFlyZone>('PATCH', `/admin/no-fly-zones/${zone.id}`, payload)
    : await write<BackendNoFlyZone>('POST', '/admin/no-fly-zones', payload);
  const mapped = toWebZone(saved);
  zones.set(exists ? zones.get().map((z) => (z.id === zone.id ? mapped : z)) : [mapped, ...zones.get()]);
}

export async function deleteZone(id: string) {
  if (LIVE) {
    await del(`/admin/no-fly-zones/${id}`);
  }
  zones.set(zones.get().filter((z) => z.id !== id));
}
