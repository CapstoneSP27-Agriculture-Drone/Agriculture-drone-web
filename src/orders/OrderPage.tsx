import { CalendarCheck, CircleCheck, CircleX, ClipboardCheck, Clock3, MessageSquareWarning, Plane, Search, Wallet, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';

import { LIVE } from '../api/config';
import { FilterPills, NoRows, SampleNote, SearchBox, SelectBox, useListParams } from '../app/list';
import { Tag, type Tone } from '../app/parts';
import { formatDate, todayInVietnam } from '../drones/model';
import {
  CANCEL_LABEL,
  isOverdue,
  matchesOrder,
  nowIso,
  ORDER_STATE_LABEL,
  queryOrders,
  type Order,
  type OrderFilter,
  type OrderState,
} from './model';
import { OrderDetail } from './OrderDetail';
import { formatMoney } from './pricing';
import { useOrders } from './store';

const FILTERS: { value: OrderFilter; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'RESCHEDULE', label: 'Chờ duyệt dời lịch' },
  { value: 'DISPUTED', label: ORDER_STATE_LABEL.DISPUTED },
  { value: 'OVERDUE', label: 'Trả tiền trễ' },
];

const STATES: { value: OrderState | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Mọi trạng thái' },
  ...(Object.entries(ORDER_STATE_LABEL) as [OrderState, string][]).map(([value, label]) => ({ value, label })),
];

const STATE_TAG: Record<OrderState, { icon: LucideIcon; tone: Tone }> = {
  PENDING_PARTNER: { icon: Search, tone: 'warn' },
  AWAITING_DEPOSIT: { icon: Wallet, tone: 'warn' },
  SCHEDULED: { icon: CalendarCheck, tone: 'ok' },
  IN_PROGRESS: { icon: Plane, tone: 'ok' },
  PENDING_ACCEPTANCE: { icon: ClipboardCheck, tone: 'warn' },
  AWAITING_FINAL_PAYMENT: { icon: Clock3, tone: 'warn' },
  COMPLETED: { icon: CircleCheck, tone: 'ok' },
  DISPUTED: { icon: MessageSquareWarning, tone: 'bad' },
  CANCELLED: { icon: CircleX, tone: 'quiet' },
};

export function OrderTag({ state }: { state: OrderState }) {
  return (
    <Tag icon={STATE_TAG[state].icon} tone={STATE_TAG[state].tone}>
      {ORDER_STATE_LABEL[state]}
    </Tag>
  );
}

function RowNote({ order, now }: { order: Order; now: string }) {
  if (order.reschedule?.state === 'PENDING') {
    return <small data-tone="warn">Xin dời sang {formatDate(order.reschedule.newDate)}</small>;
  }
  if (isOverdue(order, now)) return <small data-tone="bad">Quá hạn từ {formatDate(order.dueAt!)}</small>;
  if (order.cancelReason) return <small>{CANCEL_LABEL[order.cancelReason]}</small>;
  return null;
}

export function OrderPage() {
  const orders = useOrders();
  const { orderId } = useParams();
  const list = useListParams();
  const now = nowIso();

  const filter = list.pick('loc', FILTERS, 'ALL');
  const state = list.pick('trang-thai', STATES, 'ALL');
  const rows = queryOrders(orders, { filter, state, text: list.text }, now);

  // Màn hình rộng luôn có sẵn một hợp đồng ở khung chi tiết; xử lý xong khung này không nhảy sang cái khác.
  const [firstId] = useState(() => rows[0]?.id);
  const selected = orders.find((o) => o.id === (orderId ?? firstId));

  return (
    <div className="drone-page" data-chosen={orderId !== undefined}>
      <title>Quản lý hợp đồng | AgriDrone</title>
      <section className="panel fleet" aria-labelledby="orders-title">
        <h1 id="orders-title">
          <i>Trong hệ thống có</i>
          <b>{orders.length} hợp đồng</b>
        </h1>
        <SampleNote live={LIVE} />
        <FilterPills
          label="Lọc theo việc cần xử lý"
          options={FILTERS.map((f) => ({ ...f, count: orders.filter((o) => matchesOrder(o, f.value, now)).length }))}
          value={filter}
          onPick={(value) => list.set('loc', value, 'ALL')}
        />
        <div className="tools">
          <SearchBox label="Tìm hợp đồng" hint="Mã, vườn, khách hoặc phi công" value={list.text} onChange={(v) => list.set('tim', v)} />
          <SelectBox label="Đang" options={STATES} value={state} onPick={(value) => list.set('trang-thai', value, 'ALL')} />
        </div>

        <p className="sr-only" role="status">
          Đang hiện {rows.length} hợp đồng
        </p>
        {rows.length === 0 ? (
          <NoRows onClear={list.clear}>Không có hợp đồng nào khớp với bộ lọc này.</NoRows>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Hợp đồng</th>
                <th scope="col">Khách và phi công</th>
                <th scope="col">Ngày bay</th>
                <th scope="col">Trạng thái</th>
                <th scope="col" className="num cell-minor">
                  Giá trị
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} data-selected={o === selected}>
                  <th scope="row">
                    <Link
                      to={{ pathname: `/hop-dong/${o.id}`, search: list.search }}
                      className="row-link"
                      aria-current={o === selected ? 'true' : undefined}
                    >
                      {o.code}
                    </Link>
                    <small>{o.gardenName}</small>
                  </th>
                  <td>
                    {o.customerName}
                    <small>{o.assignment?.partnerName ?? 'Chưa có phi công'}</small>
                  </td>
                  <td>{formatDate(o.flightDate)}</td>
                  <td>
                    <OrderTag state={o.state} />
                    <RowNote order={o} now={now} />
                  </td>
                  <td className="num cell-minor">{o.assignment ? formatMoney(o.assignment.quote.total) : 'Chưa báo giá'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {selected ? (
        <OrderDetail
          key={selected.id}
          order={selected}
          orders={orders}
          today={todayInVietnam()}
          now={now}
          backTo={{ pathname: '/hop-dong', search: list.search }}
        />
      ) : (
        <section className="panel detail detail-missing">
          <p>Không tìm thấy hợp đồng này.</p>
          <Link to="/hop-dong" className="button button-quiet">
            Về danh sách hợp đồng
          </Link>
        </section>
      )}
    </div>
  );
}
