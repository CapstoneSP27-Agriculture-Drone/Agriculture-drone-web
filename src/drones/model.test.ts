import { describe, expect, it } from 'vitest';

import { approvalBlockers, approveDrone, averageStars, matchesFilter, queryDrones, type Drone, type DroneQuery } from './model';

const TODAY = '2026-12-23';

function drone(over: Partial<Drone> = {}): Drone {
  return {
    id: 'd1', brand: 'DJI', modelName: 'Agras T40', layout: 'quad-coaxial', serialNumber: 'S1', registrationNo: 'R1',
    registrationExpiryDate: '2027-06-01', maxTakeoffWeightKg: 90, tankCapacityL: 40, stateLabel: 'SUBMITTED',
    reviewNote: null, createdAt: '2026-12-01', completedOrders: 0, starCounts: [0, 0, 0, 0, 0], latestReviews: [],
    crops: [{ cropType: 'RICE', swathWidthM: 9, productivityHaPerHour: 8, state: 'SUBMITTED', reviewNote: null }],
    partner: { displayName: 'Đặng Minh Hiển', contactPhone: '', province: 'Cần Thơ', licenseClass: 'EQUIPMENT_CONTROL', licenseExpiryDate: '2027-06-01' },
    ...over,
  };
}

const all: DroneQuery = { filter: 'ALL', crop: 'ALL', search: '', sort: 'review-first' };

describe('điều kiện duyệt drone', () => {
  it('đủ điều kiện thì không có lý do chặn', () => {
    expect(approvalBlockers(drone(), TODAY)).toEqual([]);
  });

  it('giấy tờ hết hạn đúng hôm nay vẫn còn hiệu lực, qua hôm sau thì chặn', () => {
    expect(approvalBlockers(drone({ registrationExpiryDate: TODAY }), TODAY)).toEqual([]);
    expect(approvalBlockers(drone({ registrationExpiryDate: '2026-12-22' }), TODAY)).toHaveLength(1);
  });

  it('chặn drone từ 2 kg khi giấy phép chỉ dành cho dưới 2 kg', () => {
    const partner = { ...drone().partner, licenseClass: 'BASIC_UNDER_2KG' as const };
    expect(approvalBlockers(drone({ partner, maxTakeoffWeightKg: 2 }), TODAY)).toHaveLength(1);
    expect(approvalBlockers(drone({ partner, maxTakeoffWeightKg: 1.9 }), TODAY)).toEqual([]);
  });

  it('duyệt drone thì duyệt luôn cây đang chờ, giữ nguyên cây đã từ chối', () => {
    const crops: Drone['crops'] = [
      { ...drone().crops[0]! },
      { ...drone().crops[0]!, cropType: 'MANGO', state: 'DOC_REJECTED', reviewNote: 'x' },
    ];
    expect(approveDrone(drone({ crops })).crops.map((c) => c.state)).toEqual(['APPROVED', 'DOC_REJECTED']);
  });
});

describe('danh sách drone', () => {
  it('tính điểm trung bình, chưa có đánh giá thì không có điểm', () => {
    expect(averageStars(drone())).toBeNull();
    expect(averageStars(drone({ starCounts: [1, 0, 0, 0, 1] }))).toBe(3);
  });

  it('tìm được khi gõ không dấu', () => {
    expect(queryDrones([drone()], { ...all, search: 'dang hien' }, TODAY)).toHaveLength(1);
    expect(queryDrones([drone()], { ...all, search: 'CAN THO' }, TODAY)).toHaveLength(1);
    expect(queryDrones([drone()], { ...all, search: 'hien t40' }, TODAY)).toHaveLength(1);
    expect(queryDrones([drone()], { ...all, search: 'hien t50' }, TODAY)).toHaveLength(0);
  });

  it('mốc nhắc hết hạn là 30 ngày', () => {
    expect(matchesFilter(drone({ registrationExpiryDate: '2027-01-22' }), 'EXPIRING', TODAY)).toBe(true);
    expect(matchesFilter(drone({ registrationExpiryDate: '2027-01-23' }), 'EXPIRING', TODAY)).toBe(false);
  });

  it('drone chưa có đánh giá luôn nằm cuối khi xếp theo điểm', () => {
    const rows = [drone({ id: 'none' }), drone({ id: 'low', starCounts: [0, 0, 0, 0, 1] }), drone({ id: 'high', starCounts: [1, 0, 0, 0, 0] })];
    expect(queryDrones(rows, { ...all, sort: 'rating-asc' }, TODAY).map((d) => d.id)).toEqual(['low', 'high', 'none']);
    expect(queryDrones(rows, { ...all, sort: 'rating-desc' }, TODAY).map((d) => d.id)).toEqual(['high', 'low', 'none']);
  });
});
