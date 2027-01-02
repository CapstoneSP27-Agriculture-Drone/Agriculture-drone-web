import { describe, expect, it } from 'vitest';

import type { LatLng, NoFlyZone } from '../zones/model';
import { cropKind, gardenBlockers, isAreaOff, obstacleText, queryGardens, type Garden } from './model';

const TODAY = '2026-12-25';
const RULES = { areaTolerance: 0.2, minGardenPhotos: 2 };
const RING: LatLng[] = [[10, 105], [10, 105.01], [10.01, 105.01], [10.01, 105]];
const photo = (id: string, at: LatLng, inside = true) => ({ id, fileKey: null, at, inside, takenAt: '2026-12-24T00:00:00.000Z' });
const garden = (over: Partial<Garden> = {}): Garden => ({
  id: 'g', name: 'Ruộng Cờ Đỏ', customerId: 'k', owner: 'Nguyễn Thị Hoa', ownerPhone: '0900 000 302', cropType: 'RICE', cropName: 'Lúa', areaHa: 10,
  declaredAreaHa: 10, address: 'Cần Thơ', difficultTerrain: false, obstacles: [], obstacleNote: null, ring: RING, state: 'PENDING_REVIEW', reviewNote: null,
  submittedAt: '2026-12-24T00:00:00.000Z', photos: [photo('a', [10.005, 105.005]), photo('b', [10.002, 105.002])], ...over,
});
const zone = (validFrom: string, validTo: string | null): NoFlyZone => ({ id: 'z', name: 'Sân bay', ring: RING, validFrom, validTo });

describe('duyệt vườn', () => {
  it('đủ ảnh, không vướng vùng cấm thì duyệt được', () => {
    expect(gardenBlockers(garden(), [], RULES, TODAY)).toEqual([]);
  });

  it('vùng đang cấm thì chặn; vùng sắp cấm hoặc đã hết hạn thì không', () => {
    expect(gardenBlockers(garden(), [zone('2026-01-01', null)], RULES, TODAY)).toHaveLength(1);
    expect(gardenBlockers(garden(), [zone('2026-12-26', '2026-12-30'), zone('2026-01-01', '2026-12-24')], RULES, TODAY)).toEqual([]);
  });

  it('ảnh chụp ngoài ranh không được tính', () => {
    const photos = [photo('a', [10.005, 105.005]), photo('b', [10.02, 105.02], false)];
    expect(gardenBlockers(garden({ photos }), [], RULES, TODAY)).toHaveLength(1);
  });

  it('ảnh sát ngoài vạch ranh mà backend đã tính là trong ranh thì vẫn đủ', () => {
    const photos = [photo('a', [9.99999, 105.005]), photo('b', [9.99996, 105.005])];
    expect(gardenBlockers(garden({ photos }), [], RULES, TODAY)).toEqual([]);
  });

  it('vật cản gồm loại khách chọn và phần khách tự ghi', () => {
    expect(obstacleText(garden({ obstacles: ['POWER_LINE', 'WATER'], obstacleNote: 'Cột thu sóng' }))).toBe('Dây điện, Kênh mương, Cột thu sóng');
    expect(obstacleText(garden())).toBe('Khách không ghi');
  });

  it('lệch diện tích chỉ gắn cờ khi vượt 20%, không chặn duyệt', () => {
    expect(isAreaOff(garden({ declaredAreaHa: 12 }), RULES)).toBe(false);
    expect(isAreaOff(garden({ declaredAreaHa: 12.1 }), RULES)).toBe(true);
    expect(isAreaOff(garden({ declaredAreaHa: 7.9 }), RULES)).toBe(true);
    expect(gardenBlockers(garden({ declaredAreaHa: 20 }), [], RULES, TODAY)).toEqual([]);
  });

  it('vườn chờ duyệt lên đầu, ai gửi trước xem trước', () => {
    const all = [
      garden({ id: 'xong', state: 'APPROVED', submittedAt: '2026-12-25T00:00:00.000Z' }),
      garden({ id: 'sau', submittedAt: '2026-12-24T09:00:00.000Z' }),
      garden({ id: 'truoc', submittedAt: '2026-12-24T01:00:00.000Z' }),
    ];
    const query = { filter: 'ALL', crop: 'ALL', text: 'co do' } as const;
    expect(queryGardens(all, query, RULES).map((g) => g.id)).toEqual(['truoc', 'sau', 'xong']);
  });

  it('cây khách tự ghi nằm ở nhóm cây khác, không lẫn vào lúa', () => {
    expect(['Lúa', 'lúa ST25', 'Sầu riêng Ri6', 'Xoài cát'].map(cropKind)).toEqual(['RICE', 'RICE', 'DURIAN', 'MANGO']);
    expect(['Mít Thái', 'Cà phê', 'Dưa hấu'].map(cropKind)).toEqual(['OTHER', 'OTHER', 'OTHER']);
    const all = [garden({ id: 'lua' }), garden({ id: 'mit', cropName: 'Mít Thái' })];
    const pick = (crop: 'RICE' | 'OTHER') => queryGardens(all, { filter: 'ALL', crop, text: '' }, RULES).map((g) => g.id);
    expect([pick('RICE'), pick('OTHER')]).toEqual([['lua'], ['mit']]);
  });
});
