/** Nơi duy nhất giao diện lấy và sửa hợp đồng. Khi nối backend chỉ thay file này. */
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
