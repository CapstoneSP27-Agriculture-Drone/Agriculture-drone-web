import { describe, expect, it } from 'vitest';

import { todayInVietnam } from '../drones/model';
import { SAMPLE_GARDENS } from '../gardens/sample';
import type { Order } from '../orders/model';
import { SAMPLE_ORDERS } from '../orders/sample';
import type { NoFlyZone } from '../zones/model';
import { nameList, orderTasks, upcomingFlights } from './model';

const today = todayInVietnam();
const now = new Date().toISOString();
const base = SAMPLE_ORDERS.find((o) => o.state === 'SCHEDULED')!;
const order = (over: Partial<Order>): Order => ({ ...base, reschedule: null, complaint: null, ...over });

describe('việc đang chờ', () => {
  it('chỉ kể hai tên đầu, phần còn lại ghi số', () => {
    expect(nameList([], 0)).toBe('Không có');
    expect(nameList(['An', 'Bình'], 2)).toBe('An, Bình');
    // Danh sách từ backend chỉ tải vài dòng đầu nên tổng lớn hơn số tên.
    expect(nameList(['An', 'Bình'], 7)).toBe('An, Bình và 5 nữa');
  });

  it('hợp đồng vướng hai vùng cấm chỉ đếm một lần, đã hủy thì không đếm', () => {
    const garden = SAMPLE_GARDENS.find((g) => g.id === base.gardenId)!;
    const zone = (id: string): NoFlyZone => ({ id, name: id, ring: garden.ring, validFrom: today, validTo: null });
    const tasks = orderTasks([order({ id: 'a' }), order({ id: 'b', state: 'CANCELLED' })], {
      gardens: SAMPLE_GARDENS, zones: [zone('z1'), zone('z2')], today, now,
    });
    expect(tasks.map((t) => t.total)).toEqual([0, 1, 0, 0]);
  });
});

it('lịch bay: đang phun đứng đầu, sau đó theo ngày; bỏ chuyến chưa cọc và ngày đã qua', () => {
  const flights = upcomingFlights(
    [
      order({ id: 'xa', flightDate: '2027-02-10' }),
      order({ id: 'gan', flightDate: '2027-02-01' }),
      order({ id: 'chua-coc', state: 'AWAITING_DEPOSIT', flightDate: '2027-02-01' }),
      order({ id: 'da-qua', flightDate: '2027-01-01' }),
      order({ id: 'dang-phun', state: 'IN_PROGRESS', flightDate: '2027-01-20' }),
    ],
    '2027-01-20',
  );
  expect(flights.map((o) => o.id)).toEqual(['dang-phun', 'gan', 'xa']);
});
