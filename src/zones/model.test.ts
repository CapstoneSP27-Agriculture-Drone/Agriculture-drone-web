import { describe, expect, it } from 'vitest';

import {
  areaKm2, asCircle, circleRing, draftErrors, draftFrom, isSelfCrossing, newDraft, ordersBlocked, queryZones, ringsIntersect,
  zoneFrom, zoneState, type Garden, type LatLng, type NoFlyZone, type UpcomingOrder,
} from './model';

const TODAY = '2026-12-24';
const square = (lat: number, lng: number, size: number): LatLng[] => [
  [lat, lng], [lat, lng + size], [lat + size, lng + size], [lat + size, lng],
];
const zone = (over: Partial<NoFlyZone> = {}): NoFlyZone => ({
  id: 'z', name: 'Diễn tập Long Xuyên', ring: square(10, 105, 0.1), validFrom: '2027-01-02', validTo: '2027-01-05', ...over,
});

describe('thời hạn vùng cấm', () => {
  it('tính cả ngày đầu và ngày cuối', () => {
    expect(zoneState(zone({ validFrom: TODAY, validTo: TODAY }), TODAY)).toBe('ACTIVE');
    expect(zoneState(zone({ validFrom: '2026-12-01', validTo: '2026-12-23' }), TODAY)).toBe('ENDED');
    expect(zoneState(zone({ validFrom: '2026-12-25' }), TODAY)).toBe('UPCOMING');
  });

  it('không có ngày kết thúc là vĩnh viễn', () => {
    expect(zoneState(zone({ validFrom: '2020-01-01', validTo: null }), TODAY)).toBe('ACTIVE');
  });
});

describe('hình học', () => {
  const base = square(10, 105, 0.1);

  it('nhận ra giao một phần, nằm trọn bên trong, chạm cạnh và tách rời', () => {
    expect(ringsIntersect(base, square(10.05, 105.05, 0.1))).toBe(true);
    expect(ringsIntersect(base, square(10.04, 105.04, 0.01))).toBe(true);
    expect(ringsIntersect(square(10.04, 105.04, 0.01), base)).toBe(true);
    expect(ringsIntersect(base, square(10, 105.1, 0.1))).toBe(true);
    expect(ringsIntersect(base, square(10.2, 105.2, 0.1))).toBe(false);
  });

  it('nhận ra hai hình bắt chéo dù không có đỉnh nào nằm trong nhau', () => {
    const wide: LatLng[] = [[10.04, 104.9], [10.04, 105.2], [10.06, 105.2], [10.06, 104.9]];
    expect(ringsIntersect(base, wide)).toBe(true);
  });

  it('phát hiện ranh tự cắt', () => {
    expect(isSelfCrossing(base)).toBe(false);
    expect(isSelfCrossing([[10, 105], [10.1, 105.1], [10.1, 105], [10, 105.1]])).toBe(true);
  });

  it('tính diện tích vùng tròn sát πr²', () => {
    expect(areaKm2(circleRing([10, 105], 8))).toBeCloseTo(Math.PI * 64, -1);
  });

  it('nhận lại tâm và bán kính của vùng tròn, không nhận nhầm đa giác', () => {
    const circle = asCircle(circleRing([10.085, 105.712], 8))!;
    expect(circle.radiusKm).toBeCloseTo(8, 2);
    expect(circle.center[0]).toBeCloseTo(10.085, 4);
    expect(asCircle(base)).toBeNull();
  });
});

describe('hợp đồng bị vướng', () => {
  const gardens: Garden[] = [
    { id: 'in', name: '', owner: '', cropType: 'RICE', areaHa: 1, ring: square(10.05, 105.05, 0.001) },
    { id: 'out', name: '', owner: '', cropType: 'RICE', areaHa: 1, ring: square(11, 105, 0.001) },
  ];
  const order = (id: string, gardenId: string, flightDate: string): UpcomingOrder => ({
    id, code: id, gardenId, flightDate, state: 'SCHEDULED', partner: null,
  });

  it('phải trúng cả vùng lẫn ngày bay', () => {
    const orders = [
      order('sau', 'in', '2027-01-06'), order('cuoi', 'in', '2027-01-05'), order('dau', 'in', '2027-01-02'),
      order('truoc', 'in', '2027-01-01'), order('ngoai', 'out', '2027-01-03'),
    ];
    expect(ordersBlocked(zone(), orders, gardens, TODAY).map((o) => o.id)).toEqual(['dau', 'cuoi']);
  });
});

describe('danh sách và biểu mẫu', () => {
  it('tìm không dấu, vùng đang cấm đứng trước', () => {
    const zones = [
      zone({ id: 'sap' }),
      zone({ id: 'dang', validFrom: '2026-01-01', validTo: null }),
      zone({ id: 'khac', name: 'Cà Mau' }),
    ];
    expect(queryZones(zones, 'ALL', 'long xuyen', TODAY).map((z) => z.id)).toEqual(['dang', 'sap']);
    expect(queryZones(zones, 'ACTIVE', '', TODAY).map((z) => z.id)).toEqual(['dang']);
  });

  it('báo đủ lỗi khi để trống', () => {
    expect(Object.keys(draftErrors(newDraft(TODAY))).sort()).toEqual(['name', 'ring', 'validTo']);
  });

  it('chặn đảo vĩ độ với kinh độ, và ngày kết thúc trước ngày bắt đầu', () => {
    const draft = { ...newDraft(TODAY), name: 'A', shape: 'circle' as const, lat: '105,7', lng: '10,08', validTo: '2026-12-01' };
    expect(Object.keys(draftErrors(draft)).sort()).toEqual(['center', 'validTo']);
  });

  it('mở ra sửa rồi lưu lại thì vùng không đổi', () => {
    const polygon = zone();
    expect(zoneFrom(draftFrom(polygon), 'z')).toEqual(polygon);
    const round = zone({ ring: circleRing([10.0851, 105.7119], 8), validTo: null });
    const saved = zoneFrom(draftFrom(round), 'z');
    expect(saved.validTo).toBeNull();
    expect(asCircle(saved.ring)!.radiusKm).toBeCloseTo(8, 1);
  });
});
