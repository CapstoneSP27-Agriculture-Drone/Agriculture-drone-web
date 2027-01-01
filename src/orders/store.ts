/** Nơi duy nhất giao diện lấy và sửa hợp đồng. Kết nối Backend /api/v1/admin/orders khi LIVE = true. */
import { useEffect } from 'react';

import { get, write } from '../api/client';
import { LIVE } from '../api/config';
import { memoryStore } from '../app/memoryStore';
import { decideReschedule, nowIso, resolveComplaint, type Order, type OrderState } from './model';
import { SAMPLE_ORDERS } from './sample';

interface BackendAdminOrder {
  id: string;
  orderCode: string;
  status: string;
  gardenId: string | null;
  gardenName: string | null;
  customerName: string | null;
  partnerName: string | null;
  flightDate: string | null;
  totalAreaHa: number | null;
  sprayedAreaHa: number | null;
  quotedTotal: number | null;
  depositAmount: number | null;
  earlySettlementTotal: number | null;
  earlySettlementFinalDue: number | null;
  disputeNote: string | null;
  createdAt: string;
}

function mapState(raw: string): OrderState {
  const known: ReadonlySet<string> = new Set([
    'PENDING_PARTNER',
    'AWAITING_DEPOSIT',
    'SCHEDULED',
    'IN_PROGRESS',
    'PENDING_ACCEPTANCE',
    'AWAITING_FINAL_PAYMENT',
    'COMPLETED',
    'DISPUTED',
    'CANCELLED',
  ]);
  if (raw === 'PARTIALLY_DONE') return 'IN_PROGRESS';
  if (raw === 'AWAITING_ACCEPTANCE') return 'PENDING_ACCEPTANCE';
  return (known.has(raw) ? raw : 'SCHEDULED') as OrderState;
}

function toWebOrder(dto: BackendAdminOrder): Order {
  const total = Number(dto.quotedTotal ?? 0);
  const deposit = Number(dto.depositAmount ?? 0);
  return {
    id: dto.id,
    code: dto.orderCode,
    gardenId: dto.gardenId ?? '',
    gardenName: dto.gardenName ?? 'Vườn',
    customerId: '',
    customerName: dto.customerName ?? 'Khách hàng',
    customerPhone: '',
    flightDate: dto.flightDate ?? dto.createdAt.slice(0, 10),
    pesticideNote: '',
    createdAt: dto.createdAt,
    state: mapState(dto.status),
    notifiedPartners: 0,
    dueAt: null,
    assignment: dto.partnerName
      ? {
          partnerId: '',
          partnerName: dto.partnerName,
          partnerPhone: '',
          droneId: '',
          droneName: '',
          distanceKm: 0,
          workHours: 0,
          estimatedFlightKm: 0,
          flightPermit: null,
          quote: {
            flyFee: total,
            travelFee: 0,
            surcharge: 0,
            minimumTopUp: 0,
            total,
            deposit,
          },
          rates: { pricePerFlightKm: 0, commissionRate: 0.1 },
        }
      : null,
    flightLog:
      dto.sprayedAreaHa != null && Number(dto.sprayedAreaHa) > 0
        ? {
            startedAt: dto.createdAt,
            finishedAt: null,
            distanceKm: null,
            areaHa: Number(dto.sprayedAreaHa),
            photoKeys: [],
          }
        : null,
    payments: [],
    earning: null,
    cancelReason: null,
    reschedule: null,
    complaint:
      dto.status === 'DISPUTED' && dto.disputeNote
        ? {
            content: dto.disputeNote,
            evidenceKeys: [],
            sentAt: dto.createdAt,
            state: 'OPEN',
            answer: null,
            refundAmount: 0,
          }
        : null,
    events: [],
  };
}

const orders = memoryStore<Order[]>(LIVE ? [] : SAMPLE_ORDERS);
let loadingPromise: Promise<void> | null = null;

export async function refreshOrders(): Promise<void> {
  if (!LIVE) return;
  if (loadingPromise) return loadingPromise;
  loadingPromise = (async () => {
    try {
      const list = await get<BackendAdminOrder[]>('/admin/orders');
      orders.set(list.map(toWebOrder));
    } finally {
      loadingPromise = null;
    }
  })();
  return loadingPromise;
}

export function useOrders(): Order[] {
  const items = orders.use();
  useEffect(() => {
    if (LIVE) {
      void refreshOrders();
    }
  }, []);
  return items;
}

const change = (id: string, edit: (order: Order) => Order) =>
  orders.set(orders.get().map((o) => (o.id === id ? edit(o) : o)));

/** rejectReason null là đồng ý dời. */
export async function reviewReschedule(id: string, rejectReason: string | null) {
  change(id, (o) => decideReschedule(o, rejectReason, nowIso()));
}

/** refund = 0 là từ chối khiếu nại. */
export async function answerComplaint(id: string, refund: number, answer: string) {
  if (LIVE) {
    const target = orders.get().find((o) => o.id === id);
    const total = target?.assignment?.quote.total ?? 0;
    await write('POST', `/admin/orders/${id}/resolve-dispute`, {
      finalTotalAmount: Math.max(0, total - refund),
      refundToCustomerAmount: refund,
      recordViolation: false,
      violationReason: null,
      resolutionNote: answer,
    });
    await refreshOrders();
    return;
  }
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
    const res = await write('POST', `/admin/orders/${id}/early-settlement`, payload);
    await refreshOrders();
    return res;
  }
  change(id, (o) => ({ ...o, state: 'COMPLETED' }));
  return null;
}
