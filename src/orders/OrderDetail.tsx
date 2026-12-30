import { useState } from 'react';
import { Link } from 'react-router';

import { Decision } from '../app/Decision';
import { PrivateImage } from '../app/parts';
import { formatDate, formatDateTime, formatNumber } from '../drones/model';
import { useGardens } from '../gardens/store';
import { useSettings } from '../settings/store';
import { BackLink } from '../users/UserDetail';
import { useZones } from '../zones/store';
import { ComplaintForm } from './ComplaintForm';
import { EarlySettlementForm } from './EarlySettlementForm';
import {
  CANCEL_LABEL,
  isOverdue,
  PAYMENT_LABEL,
  RESCHEDULE_LABEL,
  rescheduleBlockers,
  settlementOf,
  type Assignment,
  type FlightLog,
  type Order,
} from './model';
import { OrderTag } from './OrderPage';
import { formatMoney } from './pricing';
import { reviewReschedule } from './store';

interface Props {
  order: Order;
  orders: Order[];
  today: string;
  now: string;
  backTo: { pathname: string; search: string };
}

export function OrderDetail({ order, orders, today, now, backTo }: Props) {
  const zones = useZones();
  const garden = useGardens().find((g) => g.id === order.gardenId);
  const { params } = useSettings();
  const [done, setDone] = useState('');
  const { assignment, reschedule, complaint, flightLog } = order;

  return (
    <section className="panel detail detail-plain" aria-labelledby="detail-title">
      <BackLink to={backTo} />
      <div className="detail-head">
        <h2 id="detail-title">{order.code}</h2>
        <p>{order.gardenName}</p>
        <OrderTag state={order.state} />
      </div>

      {order.state === 'IN_PROGRESS' && (
        <EarlySettlementForm
          orderId={order.id}
          measuredAreaHa={garden?.areaHa ?? 1}
          initialSprayedAreaHa={flightLog?.areaHa}
          onSettled={setDone}
        />
      )}

      {order.cancelReason && (
        <p className="note">
          <b>Lý do hủy: </b>
          {CANCEL_LABEL[order.cancelReason]}
        </p>
      )}
      {isOverdue(order, now) && (
        <p className="note" data-tone="bad">
          Khách trả trễ nên đang bị khóa tạo hợp đồng mới. Trả đủ thì hệ thống tự mở lại.
        </p>
      )}

      {reschedule && (
        <section className="facts">
          <h3>Xin dời lịch</h3>
          <p className="date-move">
            <span>{formatDate(reschedule.oldDate)}</span>
            <span className="sr-only">sang</span>
            <b>{formatDate(reschedule.newDate)}</b>
          </p>
          <dl>
            <dt>Lý do</dt>
            <dd>{RESCHEDULE_LABEL[reschedule.reason]}</dd>
            <dt>Gửi lúc</dt>
            <dd>{formatDateTime(reschedule.sentAt)}</dd>
            {reschedule.state !== 'PENDING' && (
              <>
                <dt>Kết quả</dt>
                <dd>{reschedule.state === 'APPROVED' ? 'Đã đồng ý' : 'Không đồng ý'}</dd>
              </>
            )}
          </dl>
          <p className="said">{reschedule.note}</p>
          {reschedule.rejectReason && (
            <p className="note">
              <b>Lý do không đồng ý: </b>
              {reschedule.rejectReason}
            </p>
          )}
        </section>
      )}

      {complaint && (
        <section className="facts">
          <h3>Khiếu nại của khách</h3>
          <p className="said">{complaint.content}</p>
          <small>Gửi lúc {formatDateTime(complaint.sentAt)}</small>
          <div className="documents">
            {complaint.evidenceKeys.map((key, i) => (
              <PrivateImage key={i} storageKey={key} label={`Ảnh khách gửi ${i + 1}`} />
            ))}
          </div>
          {complaint.answer && (
            <p className="note note-after">
              <b>{complaint.state === 'REFUNDED' ? `Đã hoàn ${formatMoney(complaint.refundAmount)}: ` : 'Đã từ chối: '}</b>
              {complaint.answer}
            </p>
          )}
        </section>
      )}

      <section className="facts">
        <h3>Chuyến bay</h3>
        <dl>
          <dt>Ngày bay</dt>
          <dd>{formatDate(order.flightDate)}</dd>
          <dt>Vườn</dt>
          <dd>
            <Link to={`/nguoi-dung/vuon/${order.gardenId}`} className="text-link">
              {order.gardenName}
            </Link>
            {garden && <small>{formatNumber(garden.areaHa)} ha</small>}
          </dd>
          <dt>Khách</dt>
          <dd>
            <Link to={`/nguoi-dung/thong-tin-ca-nhan/${order.customerId}`} className="text-link">
              {order.customerName}
            </Link>
            <small>{order.customerPhone}</small>
          </dd>
          {assignment ? (
            <>
              <dt>Phi công</dt>
              <dd>
                <Link to={`/phi-cong/${assignment.partnerId}`} className="text-link">
                  {assignment.partnerName}
                </Link>
                <small>
                  {assignment.partnerPhone}, cách vườn {formatNumber(assignment.distanceKm)} km
                </small>
              </dd>
              <dt>Drone</dt>
              <dd>
                <Link to={`/phi-cong/drone/${assignment.droneId}`} className="text-link">
                  {assignment.droneName}
                </Link>
              </dd>
            </>
          ) : (
            <>
              <dt>Phi công đã báo</dt>
              <dd>{order.notifiedPartners === 0 ? 'Không có ai phù hợp' : `${order.notifiedPartners} người`}</dd>
            </>
          )}
          <dt>Thuốc</dt>
          <dd>
            Khách chuẩn bị
            {order.pesticideNote && <small>{order.pesticideNote}</small>}
          </dd>
          {order.dueAt && (
            <>
              <dt>{DUE_LABEL[order.state]}</dt>
              <dd>{formatDateTime(order.dueAt)}</dd>
            </>
          )}
        </dl>
      </section>

      {assignment && <Money order={order} assignment={assignment} />}
      {flightLog && assignment && <Log log={flightLog} estimatedKm={assignment.estimatedFlightKm} />}

      <section className="facts">
        <h3>Diễn biến</h3>
        <ol className="events">
          {order.events.toReversed().map((e) => (
            <li key={e.at + e.text}>
              {e.text}
              <small>{formatDateTime(e.at)}</small>
            </li>
          ))}
        </ol>
      </section>

      {reschedule?.state === 'PENDING' && (
        <Decision
          sticky
          approveLabel="Đồng ý dời"
          rejectLabel="Không đồng ý"
          rejectHelp="Phi công đọc lý do này rồi đề xuất ngày khác hoặc hủy. Ngày bay cũ vẫn giữ."
          blockers={
            garden ? rescheduleBlockers(order, { gardenRing: garden.ring, zones, orders, rules: params, today }) : []
          }
          onApprove={async () => {
            await reviewReschedule(order.id, null);
            setDone(`Đã dời ${order.code} sang ${formatDate(reschedule.newDate)}.`);
          }}
          onReject={async (reason) => {
            await reviewReschedule(order.id, reason);
            setDone(`Giữ ngày bay ${formatDate(order.flightDate)} cho ${order.code}.`);
          }}
        />
      )}
      {order.state === 'DISPUTED' && <ComplaintForm order={order} onDone={setDone} />}
      <p className="done" role="status">
        {done}
      </p>
    </section>
  );
}

const DUE_LABEL: Partial<Record<Order['state'], string>> = {
  PENDING_PARTNER: 'Chờ nhận tới',
  AWAITING_DEPOSIT: 'Giữ chỗ tới',
  PENDING_ACCEPTANCE: 'Tự nghiệm thu lúc',
  AWAITING_FINAL_PAYMENT: 'Hạn trả tiền',
};

function Money({ order, assignment }: { order: Order; assignment: Assignment }) {
  const { quote, rates } = assignment;
  const settled = settlementOf(order);
  const signed = (value: number) => (value > 0 ? `+${formatMoney(value)}` : formatMoney(value));
  return (
    <section className="facts">
      <h3>Tiền</h3>
      <dl className="money">
        <dt>Phí bay</dt>
        <dd>{formatMoney(quote.flyFee)}</dd>
        <dt>Phí di chuyển</dt>
        <dd>{formatMoney(quote.travelFee)}</dd>
        {quote.surcharge > 0 && (
          <>
            <dt>Phụ phí địa hình khó</dt>
            <dd>{formatMoney(quote.surcharge)}</dd>
          </>
        )}
        {quote.minimumTopUp > 0 && (
          <>
            <dt>Bù cho đủ phí tối thiểu</dt>
            <dd>{formatMoney(quote.minimumTopUp)}</dd>
          </>
        )}
        <dt className="money-sum">Giá trị hợp đồng</dt>
        <dd className="money-sum">{formatMoney(quote.total)}</dd>
        {settled && (
          <>
            <dt>Chênh lệch quãng đường bay</dt>
            <dd>{signed(settled.difference)}</dd>
            <dt>{settled.finalDue > 0 ? 'Khách trả lần hai' : 'Hoàn phần thừa'}</dt>
            <dd>{formatMoney(Math.abs(settled.finalDue))}</dd>
          </>
        )}
        {order.complaint && order.complaint.refundAmount > 0 && (
          <>
            <dt>Hoàn theo khiếu nại</dt>
            <dd>{formatMoney(-order.complaint.refundAmount)}</dd>
          </>
        )}
        {settled && (
          <>
            <dt>Hoa hồng của sàn, {formatNumber(rates.commissionRate * 100)}%</dt>
            <dd>{formatMoney(settled.commission)}</dd>
            <dt>
              Phi công nhận
              {order.earning && <small>{order.earning === 'HELD' ? 'Sàn đang giữ' : 'Đã ghi nhận'}</small>}
            </dt>
            <dd>{formatMoney(settled.earning)}</dd>
          </>
        )}
      </dl>

      <h3 className="money-paid">Các khoản thanh toán</h3>
      {order.payments.length === 0 ? (
        <p className="quiet">Chưa có khoản nào.</p>
      ) : (
        <dl className="money">
          {order.payments.map((p) => (
            <div key={p.id} className="money-row">
              <dt>
                {PAYMENT_LABEL[p.type]}
                <small>{p.state === 'PENDING' ? 'Đang chờ cổng thanh toán' : formatDateTime(p.at)}</small>
              </dt>
              <dd>{formatMoney(p.type === 'REFUND' ? -p.amount : p.amount)}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

function Log({ log, estimatedKm }: { log: FlightLog; estimatedKm: number }) {
  return (
    <section className="facts">
      <h3>Nhật ký bay</h3>
      <dl>
        <dt>Bắt đầu</dt>
        <dd>{formatDateTime(log.startedAt)}</dd>
        {log.finishedAt && (
          <>
            <dt>Xong</dt>
            <dd>{formatDateTime(log.finishedAt)}</dd>
          </>
        )}
        <dt>Quãng đường ước tính</dt>
        <dd>{formatNumber(estimatedKm)} km</dd>
        {log.distanceKm !== null && (
          <>
            <dt>Quãng đường đã bay</dt>
            <dd>{formatNumber(log.distanceKm)} km</dd>
          </>
        )}
        {log.areaHa !== null && (
          <>
            <dt>Diện tích đã phun</dt>
            <dd>{formatNumber(log.areaHa)} ha</dd>
          </>
        )}
      </dl>
      {log.photoKeys.length > 0 && (
        <div className="documents">
          {log.photoKeys.map((key, i) => (
            <PrivateImage key={i} storageKey={key} label={i === 0 ? 'Ảnh màn hình nhật ký' : 'Ảnh sau khi phun'} />
          ))}
        </div>
      )}
    </section>
  );
}
