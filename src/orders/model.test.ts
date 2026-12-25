import { describe, expect, it } from 'vitest';

import { INITIAL_SETTINGS, ratesOf } from '../settings/model';
import type { LatLng, NoFlyZone } from '../zones/model';
import {
  blockedCustomerIds, decideReschedule, isOverdue, maxRefund, queryOrders, rescheduleBlockers, resolveComplaint, settlementOf,
  type Assignment, type Order,
} from './model';
import { estimatedFlightKm, quoteFor, settle } from './pricing';
import { SAMPLE_ORDERS } from './sample';

const { params, crops } = INITIAL_SETTINGS;
const rates = (cropType: string) => ratesOf(params, crops.find((c) => c.cropType === cropType)!);
const TODAY = '2026-12-25';
const NOW = '2026-12-25T03:00:00.000Z';
const RING: LatLng[] = [[10, 105], [10, 105.01], [10.01, 105.01], [10.01, 105]];

const assignment: Assignment = {
  partnerId: 'p1', partnerName: 'Phi công', partnerPhone: '', droneId: 'd1', droneName: '', distanceKm: 20, workHours: 3,
  estimatedFlightKm: 10, flightPermit: null,
  quote: { flyFee: 800_000, travelFee: 50_000, surcharge: 0, minimumTopUp: 0, total: 850_000, deposit: 425_000 },
  rates: { pricePerFlightKm: 30_000, commissionRate: 0.1 },
};
const order = (over: Partial<Order> = {}): Order => ({
  id: 'o1', code: 'HD-0001', gardenId: 'g1', gardenName: 'Ruộng Cờ Đỏ', customerId: 'k1', customerName: 'Nguyễn Thị Hoa',
  customerPhone: '0900 000 302', flightDate: '2027-01-05', pesticideNote: '', createdAt: '2026-12-20T00:00:00.000Z', state: 'SCHEDULED',
  notifiedPartners: 1, dueAt: null, assignment, flightLog: null, payments: [], earning: null, cancelReason: null, reschedule: null,
  complaint: null, events: [], ...over,
});
const asking = (newDate: string, over: Partial<Assignment> = {}) =>
  order({
    assignment: { ...assignment, ...over },
    reschedule: { reason: 'WEATHER', note: '', oldDate: '2027-01-05', newDate, sentAt: NOW, state: 'PENDING', rejectReason: null },
  });

describe('công thức tiền', () => {
  it.each([
    ['RICE', 1, 10, false, 300_000, 150_000],
    ['RICE', 5, 20, false, 850_000, 425_000],
    ['DURIAN', 2, 25, false, 900_000, 450_000],
    ['DURIAN', 2, 25, true, 980_000, 490_000],
  ] as const)('khớp ví dụ ở spec 9.1: %s %d ha, %d km', (crop, areaHa, distanceKm, difficultTerrain, total, deposit) => {
    expect(quoteFor({ areaHa, distanceKm, difficultTerrain }, rates(crop))).toMatchObject({ total, deposit });
  });

  it('các dòng phí cộng lại luôn bằng tổng, kể cả khi bù phí tối thiểu', () => {
    const q = quoteFor({ areaHa: 0.7, distanceKm: 17, difficultTerrain: true }, rates('RICE'));
    expect(q.flyFee + q.travelFee + q.surcharge + q.minimumTopUp).toBe(q.total);
    expect(q.total).toBe(300_000);
  });

  it('chênh lệch cộng vào lần trả hai, hoa hồng tính trên số cuối', () => {
    const flight = { estimatedKm: estimatedFlightKm(5, 5), actualKm: 12 };
    expect(flight.estimatedKm).toBe(10);
    expect(settle(assignment.quote, flight, assignment.rates)).toEqual({
      difference: 60_000, finalDue: 485_000, net: 910_000, commission: 91_000, earning: 819_000,
    });
  });

  it('bay ít hơn hẳn ước tính thì phải hoàn phần thừa', () => {
    const quote = { total: 300_000, deposit: 150_000 };
    expect(settle(quote, { estimatedKm: 10, actualKm: 4 }, assignment.rates).finalDue).toBe(-30_000);
  });
});

describe('dời lịch', () => {
  const context = { gardenRing: RING, zones: [] as NoFlyZone[], orders: [] as Order[], rules: params, today: TODAY };

  it('đủ 7 ngày thì dời được, thiếu thì cần giấy phép bay còn hạn', () => {
    expect(rescheduleBlockers(asking('2027-01-01'), context)).toEqual([]);
    expect(rescheduleBlockers(asking('2026-12-31'), context)).toHaveLength(1);
    const permitted = asking('2026-12-31', { flightPermit: { from: '2026-12-01', to: '2026-12-31' } });
    expect(rescheduleBlockers(permitted, context)).toEqual([]);
  });

  it('có giấy phép cũng không dời về hôm nay hoặc ngày đã qua', () => {
    const past = asking(TODAY, { flightPermit: { from: '2026-12-01', to: '2027-12-31' } });
    expect(rescheduleBlockers(past, context)).toHaveLength(1);
  });

  it('chặn ngày rơi vào vùng cấm', () => {
    const zones = [{ id: 'z', name: 'Diễn tập', ring: RING, validFrom: '2027-01-08', validTo: '2027-01-09' }];
    expect(rescheduleBlockers(asking('2027-01-09'), { ...context, zones })[0]).toContain('Diễn tập');
    expect(rescheduleBlockers(asking('2027-01-10'), { ...context, zones })).toEqual([]);
  });

  it('cộng giờ phun của phi công trong ngày mới, không tính chính nó và phi công khác', () => {
    const busy = (id: string, hours: number, partnerId = 'p1') =>
      order({ id, flightDate: '2027-01-10', assignment: { ...assignment, partnerId, workHours: hours } });
    const self = asking('2027-01-10');
    expect(rescheduleBlockers(self, { ...context, orders: [self, busy('a', 5), busy('b', 6, 'p2')] })).toEqual([]);
    expect(rescheduleBlockers(self, { ...context, orders: [busy('a', 5.5)] })).toHaveLength(1);
  });

  it('đồng ý thì đổi ngày bay, từ chối thì giữ ngày cũ; hợp đồng vẫn đã lên lịch', () => {
    const yes = decideReschedule(asking('2027-01-10'), null, NOW);
    expect(yes).toMatchObject({ flightDate: '2027-01-10', state: 'SCHEDULED', reschedule: { state: 'APPROVED' } });
    const no = decideReschedule(asking('2027-01-10'), 'Trùng lịch', NOW);
    expect(no).toMatchObject({ flightDate: '2027-01-05', state: 'SCHEDULED', reschedule: { state: 'REJECTED', rejectReason: 'Trùng lịch' } });
    expect(decideReschedule(yes, 'bấm lần hai', NOW)).toBe(yes);
  });
});

describe('khiếu nại', () => {
  const disputed = order({
    state: 'DISPUTED',
    earning: 'HELD',
    flightLog: { startedAt: NOW, finishedAt: NOW, distanceKm: 10, areaHa: 5, photoKeys: [] },
    payments: [
      { id: 'a', type: 'DEPOSIT', amount: 425_000, state: 'PAID', at: NOW },
      { id: 'b', type: 'FINAL', amount: 425_000, state: 'PAID', at: NOW },
    ],
    complaint: { content: '', evidenceKeys: [], sentAt: NOW, state: 'OPEN', answer: null, refundAmount: 0 },
  });

  it('hoàn một phần: tạo khoản hoàn, tính lại hoa hồng và thu nhập', () => {
    const after = resolveComplaint(disputed, 100_000, 'Phun sót', NOW);
    expect(after).toMatchObject({ state: 'COMPLETED', earning: 'RELEASED', complaint: { state: 'REFUNDED', refundAmount: 100_000 } });
    expect(after.payments.at(-1)).toMatchObject({ type: 'REFUND', amount: 100_000, state: 'PENDING' });
    expect(settlementOf(after)).toMatchObject({ net: 750_000, commission: 75_000, earning: 675_000 });
  });

  it('từ chối: không có khoản hoàn, tiền giữ nguyên', () => {
    const after = resolveComplaint(disputed, 0, 'Không đủ căn cứ', NOW);
    expect(after).toMatchObject({ state: 'COMPLETED', earning: 'RELEASED', complaint: { state: 'REJECTED' } });
    expect(after.payments).toHaveLength(2);
    expect(settlementOf(after)?.earning).toBe(765_000);
  });

  it('chỉ hoàn được tới số khách đã trả, và chỉ xử lý một lần', () => {
    expect(maxRefund(disputed)).toBe(850_000);
    const after = resolveComplaint(disputed, 0, 'Xong', NOW);
    expect(resolveComplaint(after, 50_000, 'Lần hai', NOW)).toBe(after);
  });
});

describe('danh sách', () => {
  const late = order({ id: 'late', state: 'AWAITING_FINAL_PAYMENT', dueAt: '2026-12-24T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z' });

  it('trả trễ thì khóa khách, trả đủ thì hết khóa', () => {
    expect(isOverdue(late, NOW)).toBe(true);
    expect([...blockedCustomerIds([late], NOW)]).toEqual(['k1']);
    expect(blockedCustomerIds([{ ...late, state: 'COMPLETED' }], NOW).size).toBe(0);
  });

  it('việc cần xử lý đứng đầu, tìm được không dấu và bằng số điện thoại gõ liền', () => {
    const all = [order({ id: 'new' }), late];
    const find = (text: string) => queryOrders(all, { filter: 'ALL', state: 'ALL', text }, NOW).map((o) => o.id);
    expect(find('')).toEqual(['late', 'new']);
    expect(find('co do hoa')).toHaveLength(2);
    expect(find('0900000302')).toHaveLength(2);
    expect(find('khong co')).toHaveLength(0);
  });
});

describe('dữ liệu mẫu', () => {
  it('đủ mọi trạng thái, diễn biến theo đúng thứ tự thời gian và không nằm ở tương lai', () => {
    const now = new Date().toISOString();
    expect(new Set(SAMPLE_ORDERS.map((o) => o.state)).size).toBe(9);
    for (const o of SAMPLE_ORDERS) {
      const times = o.events.map((e) => e.at);
      expect(times, o.code).toEqual(times.toSorted());
      expect(times.at(-1)! <= now, o.code).toBe(true);
    }
  });
});
