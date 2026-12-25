/** Kiểu dữ liệu và luật của hợp đồng (Order), FLOWS_SPEC §5, §6.3, §7.3 đến §7.6. */
import { daysUntil, formatDate, formatNumber, plain } from '../drones/model';
import type { Params } from '../settings/model';
import { isActiveOn, ringsIntersect, type LatLng, type NoFlyZone } from '../zones/model';
import { settle, type Quote, type Settlement } from './pricing';

export type OrderState =
  | 'PENDING_PARTNER'
  | 'AWAITING_DEPOSIT'
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'PENDING_ACCEPTANCE'
  | 'AWAITING_FINAL_PAYMENT'
  | 'COMPLETED'
  | 'DISPUTED'
  | 'CANCELLED';

export type CancelReason = 'NO_PARTNER' | 'HOLD_EXPIRED' | 'CUSTOMER_CANCEL' | 'PARTNER_CANCEL';

export interface Payment {
  id: string;
  type: 'DEPOSIT' | 'FINAL' | 'REFUND';
  amount: number;
  /** PENDING: đã tạo, cổng thanh toán chưa báo về. */
  state: 'PENDING' | 'PAID';
  at: string;
}

export interface Reschedule {
  reason: 'WEATHER' | 'INCIDENT';
  note: string;
  oldDate: string;
  newDate: string;
  sentAt: string;
  state: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectReason: string | null;
}

export interface Complaint {
  content: string;
  evidenceKeys: (string | null)[];
  sentAt: string;
  state: 'OPEN' | 'REJECTED' | 'REFUNDED';
  /** Câu trả lời của quản lý, khách và phi công cùng đọc. */
  answer: string | null;
  refundAmount: number;
}

export interface FlightLog {
  startedAt: string;
  finishedAt: string | null;
  distanceKm: number | null;
  areaHa: number | null;
  photoKeys: (string | null)[];
}

/** Phi công đã nhận đơn, cùng số liệu chốt lúc nhận. Bảng giá đổi sau đó thì hợp đồng này không đổi theo. */
export interface Assignment {
  partnerId: string;
  partnerName: string;
  partnerPhone: string;
  droneId: string;
  droneName: string;
  distanceKm: number;
  workHours: number;
  estimatedFlightKm: number;
  /** Giấy phép bay của phi công: dời lịch trong thời hạn này thì không cần đủ 7 ngày. */
  flightPermit: { from: string; to: string } | null;
  quote: Quote;
  rates: { pricePerFlightKm: number; commissionRate: number };
}

export interface OrderEvent {
  at: string;
  text: string;
}

export interface Order {
  id: string;
  code: string;
  gardenId: string;
  /** Chép từ vườn để danh sách tìm được mà không phải ghép bảng. */
  gardenName: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  flightDate: string;
  /** Lời khách dặn thêm, có thể trống. Thuốc luôn do khách chuẩn bị nên không có trường ai lo thuốc. */
  pesticideNote: string;
  createdAt: string;
  state: OrderState;
  notifiedPartners: number;
  /** Hạn của trạng thái hiện tại: chờ nhận, giữ chỗ, tự nghiệm thu hoặc hạn trả tiền. */
  dueAt: string | null;
  assignment: Assignment | null;
  flightLog: FlightLog | null;
  payments: Payment[];
  /** HELD: sàn đang giữ, RELEASED: đã ghi nhận cho phi công. */
  earning: 'HELD' | 'RELEASED' | null;
  cancelReason: CancelReason | null;
  reschedule: Reschedule | null;
  complaint: Complaint | null;
  events: OrderEvent[];
}

export const ORDER_STATE_LABEL: Record<OrderState, string> = {
  PENDING_PARTNER: 'Đang tìm phi công',
  AWAITING_DEPOSIT: 'Chờ đặt cọc',
  SCHEDULED: 'Đã lên lịch',
  IN_PROGRESS: 'Đang phun',
  PENDING_ACCEPTANCE: 'Chờ nghiệm thu',
  AWAITING_FINAL_PAYMENT: 'Chờ thanh toán',
  COMPLETED: 'Hoàn tất',
  DISPUTED: 'Có khiếu nại',
  CANCELLED: 'Đã hủy',
};

export const CANCEL_LABEL: Record<CancelReason, string> = {
  NO_PARTNER: 'Không có phi công nhận',
  HOLD_EXPIRED: 'Khách không đặt cọc kịp',
  CUSTOMER_CANCEL: 'Khách hủy',
  PARTNER_CANCEL: 'Phi công hủy',
};

export const PAYMENT_LABEL: Record<Payment['type'], string> = { DEPOSIT: 'Đặt cọc', FINAL: 'Trả phần còn lại', REFUND: 'Hoàn cho khách' };
export const RESCHEDULE_LABEL: Record<Reschedule['reason'], string> = { WEATHER: 'Thời tiết xấu', INCIDENT: 'Sự cố' };

export const nowIso = () => new Date().toISOString();

/** Chưa bay, còn có thể vướng vùng cấm. */
export const isBeforeFlight = (order: Order) =>
  order.state === 'PENDING_PARTNER' || order.state === 'AWAITING_DEPOSIT' || order.state === 'SCHEDULED';

export const isOverdue = (order: Order, now: string) =>
  order.state === 'AWAITING_FINAL_PAYMENT' && order.dueAt !== null && order.dueAt < now;

/** Khách còn hợp đồng quá hạn trả thì không tạo được hợp đồng mới; trả đủ là tự mở (§7.3). */
export const blockedCustomerIds = (orders: Order[], now: string) =>
  new Set(orders.filter((o) => isOverdue(o, now)).map((o) => o.customerId));

/** Số tiền cuối của hợp đồng, có sau khi phi công nhập nhật ký bay. */
export function settlementOf(order: Order, refunded = order.complaint?.refundAmount ?? 0): Settlement | null {
  const { assignment, flightLog } = order;
  if (!assignment || flightLog?.distanceKm == null) return null;
  return settle(
    assignment.quote,
    { estimatedKm: assignment.estimatedFlightKm, actualKm: flightLog.distanceKm },
    assignment.rates,
    refunded,
  );
}

/* Dời lịch, §7.4 */

interface RescheduleContext {
  gardenRing: LatLng[];
  zones: NoFlyZone[];
  orders: Order[];
  rules: Pick<Params, 'minLeadDays' | 'dailyWorkHours'>;
  today: string;
}

/** Lý do không dời được sang ngày phi công đề xuất. Mảng rỗng nghĩa là dời được. */
export function rescheduleBlockers(order: Order, { gardenRing, zones, orders, rules, today }: RescheduleContext): string[] {
  const { assignment, reschedule } = order;
  if (!assignment || !reschedule) return [];
  const date = reschedule.newDate;
  if (date <= today) return ['Ngày đề xuất đã tới hoặc đã qua, phi công cần đề xuất ngày khác.'];

  const blockers = zones
    .filter((z) => isActiveOn(z, date) && ringsIntersect(z.ring, gardenRing))
    .map((z) => `Ngày mới rơi vào thời gian cấm bay của ${z.name}.`);

  const others = orders.filter(
    (o) =>
      o.id !== order.id &&
      o.assignment?.partnerId === assignment.partnerId &&
      o.flightDate === date &&
      (o.state === 'SCHEDULED' || o.state === 'AWAITING_DEPOSIT'),
  );
  const hours = others.reduce((sum, o) => sum + o.assignment!.workHours, assignment.workHours);
  if (hours > rules.dailyWorkHours) {
    blockers.push(`Hôm đó phi công phải phun ${formatNumber(hours)} giờ, quá mức ${formatNumber(rules.dailyWorkHours)} giờ mỗi ngày.`);
  }

  const permit = assignment.flightPermit;
  const permitted = permit !== null && permit.from <= date && date <= permit.to;
  if (daysUntil(date, today) < rules.minLeadDays && !permitted) {
    blockers.push(`Ngày mới còn dưới ${rules.minLeadDays} ngày và nằm ngoài thời hạn giấy phép bay của phi công.`);
  }
  return blockers;
}

export function decideReschedule(order: Order, rejectReason: string | null, now: string): Order {
  if (order.reschedule?.state !== 'PENDING') return order;
  const { oldDate, newDate } = order.reschedule;
  const approved = rejectReason === null;
  return {
    ...order,
    flightDate: approved ? newDate : order.flightDate,
    reschedule: { ...order.reschedule, state: approved ? 'APPROVED' : 'REJECTED', rejectReason },
    events: [
      ...order.events,
      {
        at: now,
        text: approved
          ? `Dời ngày bay từ ${formatDate(oldDate)} sang ${formatDate(newDate)}`
          : `Không đồng ý dời lịch, giữ ngày ${formatDate(order.flightDate)}`,
      },
    ],
  };
}

/* Khiếu nại, §7.5 */

/** Nhiều nhất là số khách đã trả thật cho hợp đồng này. */
export const maxRefund = (order: Order) => {
  const paid = order.payments.filter((p) => p.state === 'PAID');
  return paid.reduce((sum, p) => sum + (p.type === 'REFUND' ? -p.amount : p.amount), 0);
};

/** refund = 0 là từ chối khiếu nại. Cả hai trường hợp hợp đồng về Hoàn tất và ghi nhận thu nhập cho phi công. */
export function resolveComplaint(order: Order, refund: number, answer: string, now: string): Order {
  if (order.state !== 'DISPUTED' || !order.complaint) return order;
  return {
    ...order,
    state: 'COMPLETED',
    earning: 'RELEASED',
    complaint: { ...order.complaint, state: refund > 0 ? 'REFUNDED' : 'REJECTED', answer, refundAmount: refund },
    payments:
      refund > 0
        ? [...order.payments, { id: `${order.id}-hoan`, type: 'REFUND', amount: refund, state: 'PENDING', at: now }]
        : order.payments,
    events: [...order.events, { at: now, text: refund > 0 ? 'Hoàn một phần theo khiếu nại' : 'Từ chối khiếu nại' }],
  };
}

/* Danh sách */

export type OrderFilter = 'ALL' | 'RESCHEDULE' | 'DISPUTED' | 'OVERDUE';

export function matchesOrder(order: Order, filter: OrderFilter, now: string): boolean {
  switch (filter) {
    case 'ALL':
      return true;
    case 'RESCHEDULE':
      return order.reschedule?.state === 'PENDING';
    case 'DISPUTED':
      return order.state === 'DISPUTED';
    case 'OVERDUE':
      return isOverdue(order, now);
  }
}

const needsManager = (order: Order, now: string) =>
  matchesOrder(order, 'RESCHEDULE', now) || matchesOrder(order, 'DISPUTED', now) || isOverdue(order, now);

/** Việc quản lý phải xử lý lên đầu, sau đó hợp đồng mới tạo trước. */
export function queryOrders(
  orders: Order[],
  query: { filter: OrderFilter; state: OrderState | 'ALL'; text: string },
  now: string,
): Order[] {
  const words = plain(query.text).split(/\s+/).filter(Boolean);
  return orders
    .filter((o) => matchesOrder(o, query.filter, now) && (query.state === 'ALL' || o.state === query.state))
    .filter((o) => {
      const text = plain(
        `${o.code} ${o.gardenName} ${o.customerName} ${o.customerPhone} ${o.customerPhone.replaceAll(' ', '')} ${o.assignment?.partnerName ?? ''}`,
      );
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => Number(needsManager(b, now)) - Number(needsManager(a, now)) || b.createdAt.localeCompare(a.createdAt));
}
