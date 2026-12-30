/** Nơi duy nhất giao diện lấy và sửa hợp đồng. Khi nối backend chỉ thay file này. */
import { write } from '../api/client';
import { LIVE } from '../api/config';
import { memoryStore } from '../app/memoryStore';
import { decideReschedule, nowIso, resolveComplaint, type Order } from './model';
import { SAMPLE_ORDERS } from './sample';

const orders = memoryStore(SAMPLE_ORDERS);

export const useOrders = orders.use;

const change = (id: string, edit: (order: Order) => Order) => orders.set(orders.get().map((o) => (o.id === id ? edit(o) : o)));

/** rejectReason null là đồng ý dời. */
export async function reviewReschedule(id: string, rejectReason: string | null) {
  change(id, (o) => decideReschedule(o, rejectReason, nowIso()));
}

/** refund = 0 là từ chối khiếu nại. */
export async function answerComplaint(id: string, refund: number, answer: string) {
  change(id, (o) => resolveComplaint(o, refund, answer, nowIso()));
}

export interface EarlySettlementPayload {
  confirmedSprayedAreaHa: number;
  recordViolation: boolean;
  violationReason?: string | null;
  refundedAmount?: number;
}

export async function settleOrderEarly(id: string, payload: EarlySettlementPayload) {
  if (LIVE) {
    return write('POST', `/admin/orders/${id}/early-settlement`, payload);
  }
  change(id, (o) => ({ ...o, state: 'COMPLETED' }));
  return null;
}
