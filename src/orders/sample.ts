/**
 * DỮ LIỆU MẪU: hợp đồng, thanh toán, khiếu nại đều là bịa. Mốc giờ tính từ lúc mở trang để
 * trạng thái nào cũng còn đúng hạn của nó.
 */
import { LIVE } from '../api/config';
import { todayInVietnam } from '../drones/model';
import { SAMPLE_DRONES } from '../drones/sample';
import { SAMPLE_GARDENS } from '../gardens/sample';
import { INITIAL_SETTINGS, ratesOf } from '../settings/model';
import type { Assignment, CancelReason, Order, OrderEvent, OrderState, Payment, Reschedule } from './model';
import { estimatedFlightKm, quoteFor, settle } from './pricing';

const HOUR = 3_600_000;
const DAY = 24;
const start = Date.now();
/** Số giờ tính từ bây giờ, âm là đã qua. */
const at = (hours: number) => new Date(start + hours * HOUR).toISOString();
const dateAt = (hours: number) => todayInVietnam(new Date(start + hours * HOUR));
/** Đưa về 7 giờ sáng cùng ngày ở Việt Nam, giờ thường đi phun. */
const atSeven = (hours: number) => (Date.parse(`${dateAt(hours)}T07:00:00+07:00`) - start) / HOUR;
const { params, crops } = INITIAL_SETTINGS;
const photo = LIVE ? null : 'mau';

interface Entry {
  n: number;
  garden: string;
  drone?: string;
  km?: number;
  state: OrderState;
  /** Bay cách bây giờ bao nhiêu giờ. */
  flight: number;
  /** Tạo cách ngày bay bao nhiêu ngày. */
  lead?: number;
  note?: string;
  /** Quãng đường bay thật so với ước tính. */
  flown?: number;
  permit?: boolean;
  reschedule?: { toDays: number; reason: Reschedule['reason']; note: string };
  complaint?: { content: string; refund?: number; answer?: string };
  cancel?: { reason: CancelReason; paid?: boolean; refunded?: boolean; text: string };
  notified?: number;
}

const ORDER_STEPS: OrderState[] = [
  'PENDING_PARTNER', 'AWAITING_DEPOSIT', 'SCHEDULED', 'IN_PROGRESS', 'PENDING_ACCEPTANCE', 'AWAITING_FINAL_PAYMENT', 'COMPLETED',
];

function assign(e: Entry, garden: (typeof SAMPLE_GARDENS)[number]): Assignment | null {
  if (!e.drone) return null;
  const drone = SAMPLE_DRONES.find((d) => d.id === e.drone)!;
  const skill = drone.crops.find((c) => c.cropType === garden.cropType && c.state === 'APPROVED');
  if (!skill) throw new Error(`Drone ${e.drone} chưa được duyệt phun cây của vườn ${garden.name}`);
  const crop = crops.find((c) => c.cropType === garden.cropType)!;
  const distanceKm = e.km ?? 10;
  return {
    partnerId: drone.partner.id,
    partnerName: drone.partner.displayName,
    partnerPhone: drone.partner.contactPhone,
    droneId: drone.id,
    droneName: `${drone.brand} ${drone.modelName}`,
    distanceKm,
    workHours: garden.areaHa / skill.productivityHaPerHour,
    estimatedFlightKm: estimatedFlightKm(garden.areaHa, skill.swathWidthM),
    flightPermit: e.permit === false ? null : { from: dateAt(-60 * DAY), to: dateAt(45 * DAY) },
    quote: quoteFor({ areaHa: garden.areaHa, distanceKm, difficultTerrain: garden.difficultTerrain }, ratesOf(params, crop)),
    rates: { pricePerFlightKm: params.pricePerFlightKm, commissionRate: params.commissionRate },
  };
}

function build(entry: Entry): Order {
  // Chuyến trong hôm nay giữ nguyên để không rơi vào tương lai.
  const e = Math.abs(entry.flight) < DAY ? entry : { ...entry, flight: atSeven(entry.flight) };
  const garden = SAMPLE_GARDENS.find((g) => g.id === e.garden)!;
  const assignment = assign(e, garden);
  const id = `o${e.n}`;
  const reached = (state: OrderState) => {
    if (e.state === 'CANCELLED') return state === 'AWAITING_DEPOSIT' ? assignment !== null : state === 'SCHEDULED' && Boolean(e.cancel?.paid);
    return ORDER_STEPS.indexOf(state) <= ORDER_STEPS.indexOf(e.state === 'DISPUTED' ? 'COMPLETED' : e.state);
  };

  // Hai trạng thái đầu có hạn rất ngắn nên tính từ bây giờ, còn lại tính lùi từ ngày bay.
  const created = e.state === 'PENDING_PARTNER' ? -5 : e.state === 'AWAITING_DEPOSIT' ? -2 : Math.min(e.flight - (e.lead ?? 9) * DAY, -3);
  const accepted = e.state === 'AWAITING_DEPOSIT' ? -0.2 : created + 2;
  const paid = accepted + 0.3;
  const done = e.flight + 2;
  const signed = done + 5;
  const settled = signed + 20;

  const events: OrderEvent[] = [{ at: at(created), text: 'Khách tạo hợp đồng' }];
  const payments: Payment[] = [];
  if (reached('AWAITING_DEPOSIT')) events.push({ at: at(accepted), text: `${assignment!.partnerName} nhận đơn` });
  if (reached('SCHEDULED')) {
    events.push({ at: at(paid), text: 'Khách đặt cọc, hợp đồng lên lịch' });
    payments.push({ id: `${id}-coc`, type: 'DEPOSIT', amount: assignment!.quote.deposit, state: 'PAID', at: at(paid) });
  }
  const started = e.state !== 'CANCELLED' && reached('IN_PROGRESS');
  if (started) events.push({ at: at(e.flight), text: 'Bắt đầu phun' });

  const finished = e.state !== 'CANCELLED' && reached('PENDING_ACCEPTANCE');
  const distanceKm = finished ? Number((assignment!.estimatedFlightKm * (e.flown ?? 1.1)).toFixed(1)) : null;
  if (finished) events.push({ at: at(done), text: 'Phun xong, phi công nhập nhật ký bay' });
  if (e.state !== 'CANCELLED' && reached('AWAITING_FINAL_PAYMENT')) events.push({ at: at(signed), text: 'Khách nghiệm thu' });
  if (e.state !== 'CANCELLED' && reached('COMPLETED')) {
    const flight = { estimatedKm: assignment!.estimatedFlightKm, actualKm: distanceKm! };
    const { finalDue } = settle(assignment!.quote, flight, assignment!.rates);
    events.push({ at: at(settled), text: 'Khách trả đủ, hợp đồng hoàn tất' });
    payments.push({ id: `${id}-cuoi`, type: 'FINAL', amount: finalDue, state: 'PAID', at: at(settled) });
  }

  const refund = e.complaint?.refund ?? 0;
  if (e.complaint) {
    events.push({ at: at(settled + 6), text: 'Khách gửi khiếu nại' });
    if (e.complaint.answer) {
      events.push({ at: at(settled + 30), text: refund > 0 ? 'Hoàn một phần theo khiếu nại' : 'Từ chối khiếu nại' });
      if (refund > 0) payments.push({ id: `${id}-hoan`, type: 'REFUND', amount: refund, state: 'PAID', at: at(settled + 31) });
    }
  }
  if (e.cancel) {
    // Sau khi cọc mới hủy thì lùi lại cho đúng luật hủy trong 24 giờ.
    const when = !assignment ? created + params.offerTimeoutHours : !e.cancel.paid ? accepted + 0.5 : paid + (e.cancel.refunded ? 6 : 40);
    events.push({ at: at(when), text: e.cancel.text });
    if (e.cancel.refunded) {
      payments.push({ id: `${id}-hoan`, type: 'REFUND', amount: assignment!.quote.deposit, state: 'PAID', at: at(when + 0.1) });
    }
  }
  if (e.reschedule) events.push({ at: at(-3), text: 'Phi công xin dời lịch' });

  const flightDate = dateAt(e.flight);
  const dueAt: Partial<Record<OrderState, string>> = {
    PENDING_PARTNER: at(created + params.offerTimeoutHours),
    AWAITING_DEPOSIT: at(accepted + params.quoteHoldMinutes / 60),
    PENDING_ACCEPTANCE: at(done + params.autoAcceptHours),
    AWAITING_FINAL_PAYMENT: at(signed + params.finalPaymentDueDays * DAY),
  };

  return {
    id,
    code: `HD-${String(e.n).padStart(4, '0')}`,
    gardenId: garden.id,
    gardenName: garden.name,
    customerId: garden.customerId,
    customerName: garden.owner,
    customerPhone: garden.ownerPhone,
    flightDate,
    pesticideNote: e.note ?? '',
    createdAt: at(created),
    state: e.state,
    notifiedPartners: e.notified ?? 3,
    dueAt: dueAt[e.state] ?? null,
    assignment,
    flightLog: started
      ? {
          startedAt: at(e.flight),
          finishedAt: finished ? at(done) : null,
          distanceKm,
          areaHa: finished ? garden.areaHa : null,
          photoKeys: finished ? [photo, photo] : [],
        }
      : null,
    payments,
    earning:
      e.state === 'DISPUTED' ? 'HELD' : e.state !== 'COMPLETED' ? null : e.complaint || settled < -params.complaintWindowDays * DAY ? 'RELEASED' : 'HELD',
    cancelReason: e.cancel?.reason ?? null,
    reschedule: e.reschedule
      ? {
          reason: e.reschedule.reason,
          note: e.reschedule.note,
          oldDate: flightDate,
          newDate: dateAt(e.reschedule.toDays * DAY),
          sentAt: at(-3),
          state: 'PENDING',
          rejectReason: null,
        }
      : null,
    complaint: e.complaint
      ? {
          content: e.complaint.content,
          evidenceKeys: [photo, photo],
          sentAt: at(settled + 6),
          state: !e.complaint.answer ? 'OPEN' : refund > 0 ? 'REFUNDED' : 'REJECTED',
          answer: e.complaint.answer ?? null,
          refundAmount: refund,
        }
      : null,
    events,
  };
}

const ENTRIES: Entry[] = [
  { n: 28, garden: 'g14', drone: 'd001', km: 24, state: 'COMPLETED', flight: -26 * DAY, flown: 1.15 },
  { n: 29, garden: 'g2', drone: 'd002', km: 13, state: 'COMPLETED', flight: -19 * DAY, flown: 1.2,
    complaint: { content: 'Bờ phía kênh bị sót một dải khoảng 5 mét.', refund: 100_000, answer: 'Ảnh khách gửi cho thấy có sót. Hoàn 100.000 đồng tiền công phần này.' } },
  { n: 30, garden: 'g13', state: 'CANCELLED', flight: -6 * DAY, notified: 0,
    cancel: { reason: 'NO_PARTNER', text: 'Hết 12 giờ không có phi công nhận, hệ thống hủy' } },
  { n: 31, garden: 'g6', drone: 'd008', km: 14, state: 'CANCELLED', flight: 3 * DAY, lead: 12,
    cancel: { reason: 'CUSTOMER_CANCEL', paid: true, text: 'Khách hủy sau 24 giờ, mất tiền cọc' } },
  { n: 32, garden: 'g11', drone: 'd011', km: 27, state: 'CANCELLED', flight: 4 * DAY, lead: 10,
    cancel: { reason: 'PARTNER_CANCEL', paid: true, refunded: true, text: 'Phi công hủy, hoàn toàn bộ tiền cọc' } },
  { n: 33, garden: 'g9', drone: 'd006', km: 9, state: 'CANCELLED', flight: 5 * DAY, lead: 9,
    cancel: { reason: 'HOLD_EXPIRED', text: 'Quá 30 phút chưa có tiền cọc, hệ thống hủy' } },
  { n: 34, garden: 'g3', drone: 'd002', km: 18, state: 'DISPUTED', flight: -3.2 * DAY, flown: 1.4,
    complaint: { content: 'Quãng đường bay tính tiền nhiều hơn hẳn lúc báo giá. Máy quay về châm thuốc nhiều lần, tôi không được báo trước.' } },
  { n: 35, garden: 'g5', drone: 'd015', km: 12, state: 'DISPUTED', flight: -2.5 * DAY,
    complaint: { content: 'Hai hàng xoài cuối vườn lá còn khô, hình như chưa phun tới.' } },
  { n: 36, garden: 'g12', drone: 'd012', km: 15, state: 'AWAITING_FINAL_PAYMENT', flight: -6 * DAY, flown: 1.12 },
  { n: 37, garden: 'g8', drone: 'd006', km: 8, state: 'AWAITING_FINAL_PAYMENT', flight: -1.5 * DAY, flown: 0.95 },
  { n: 38, garden: 'g1', drone: 'd003', km: 32, state: 'COMPLETED', flight: -2.6 * DAY, flown: 1.08 },
  { n: 39, garden: 'g10', drone: 'd011', km: 7, state: 'PENDING_ACCEPTANCE', flight: -8, flown: 1.3 },
  { n: 40, garden: 'g6', drone: 'd015', km: 16, state: 'IN_PROGRESS', flight: -0.6 },
  { n: 41, garden: 'g1', drone: 'd001', km: 11, state: 'SCHEDULED', flight: 9 * DAY, lead: 12, note: 'Thuốc đã mua đủ, để ở chòi đầu ruộng.' },
  { n: 42, garden: 'g4', drone: 'd015', km: 19, state: 'SCHEDULED', flight: 8 * DAY, lead: 11,
    reschedule: { toDays: 12, reason: 'INCIDENT', note: 'Khu vực đang kéo đường dây điện tới hết tuần sau, xin lùi sang sau ngày đó.' } },
  { n: 43, garden: 'g5', drone: 'd015', km: 12, state: 'AWAITING_DEPOSIT', flight: 16 * DAY },
  { n: 44, garden: 'g7', drone: 'd006', km: 10, state: 'SCHEDULED', flight: 10 * DAY, lead: 14,
    reschedule: { toDays: 13, reason: 'WEATHER', note: 'Dự báo mưa lớn hai ngày liền, xin lùi ba ngày.' } },
  { n: 45, garden: 'g8', state: 'PENDING_PARTNER', flight: 13 * DAY, notified: 2 },
  { n: 46, garden: 'g8', drone: 'd006', km: 8, state: 'SCHEDULED', flight: 19 * DAY, lead: 22 },
  { n: 47, garden: 'g9', drone: 'd006', km: 9, state: 'SCHEDULED', flight: 11 * DAY, lead: 13 },
  { n: 48, garden: 'g15', drone: 'd008', km: 38, state: 'AWAITING_DEPOSIT', flight: 8 * DAY },
  { n: 49, garden: 'g10', drone: 'd011', km: 7, state: 'SCHEDULED', flight: 10 * DAY, lead: 12, permit: false,
    reschedule: { toDays: 5, reason: 'INCIDENT', note: 'Hôm đó phải đưa máy đi bảo trì, xin bay sớm hơn năm ngày.' } },
  { n: 50, garden: 'g12', state: 'PENDING_PARTNER', flight: 14 * DAY, notified: 1 },
];

export const SAMPLE_ORDERS: Order[] = ENTRIES.map(build);
