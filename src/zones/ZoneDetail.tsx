import { useState } from 'react';
import { Link } from 'react-router';

import { CROP_LABEL, formatDate, formatNumber } from '../drones/model';
import { ORDER_STATE_LABEL, type Order } from '../orders/model';
import { areaKm2, asCircle, zoneState, type MapGarden, type NoFlyZone } from './model';
import { BackLink, zonePeriod, ZoneStateTag } from './ZonePage';

interface Props {
  zone: NoFlyZone;
  today: string;
  gardens: MapGarden[];
  orders: Order[];
  backTo: { pathname: string; search: string };
  editTo: { pathname: string; search: string };
  done: string;
  onEnd: () => void;
  onDelete: () => void;
}

/** Danh sách vừa được thay bằng khung này, đưa con trỏ bàn phím theo sang. */
export function focusOnMount(el: HTMLElement | null) {
  el?.focus({ preventScroll: true });
}

export function ZoneDetail({ zone, today, gardens, orders, backTo, editTo, done, onEnd, onDelete }: Props) {
  const [confirming, setConfirming] = useState(false);
  const state = zoneState(zone, today);
  const circle = asCircle(zone.ring);
  const canEnd = state === 'ACTIVE' && zone.validTo !== today;

  return (
    <section className="panel detail zone-panel" aria-labelledby="zone-title">
      <BackLink to={backTo}>Danh sách vùng cấm</BackLink>
      <h1 id="zone-title" tabIndex={-1} ref={focusOnMount}>
        {zone.name}
      </h1>
      <ZoneStateTag state={state} />

      <dl className="zone-facts">
        <dt>Thời hạn</dt>
        <dd>{zonePeriod(zone)}</dd>
        <dt>Diện tích</dt>
        <dd>{formatNumber(areaKm2(zone.ring))} km²</dd>
        <dt>Hình dạng</dt>
        <dd>{circle ? `Tròn, bán kính ${formatNumber(circle.radiusKm)} km` : `Đa giác ${zone.ring.length} điểm`}</dd>
      </dl>

      {state !== 'ENDED' && (
        <>
          <section className="zone-block">
            <h2>Hợp đồng bị vướng</h2>
            <BlockedOrders orders={orders} empty="Không có hợp đồng nào bay trong vùng này vào thời gian cấm." />
          </section>
          <section className="zone-block">
            <h2>Vườn trong vùng</h2>
            {gardens.length === 0 ? (
              <p className="quiet">Chưa có vườn nào.</p>
            ) : (
              <>
                <p className="quiet">
                  {state === 'ACTIVE'
                    ? 'Trong thời gian cấm, vườn mới ở đây không gửi duyệt được và không đặt được ngày bay.'
                    : 'Khách không đặt được ngày bay rơi vào thời gian cấm.'}
                </p>
                <ul>
                  {gardens.map((g) => (
                    <li key={g.id}>
                      <b>{g.name}</b>
                      <small>
                        {g.owner}, {CROP_LABEL[g.cropType].toLowerCase()} {formatNumber(g.areaHa)} ha
                      </small>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </>
      )}

      <p className="done" role="status">
        {done}
      </p>
      <div className="zone-actions">
        {confirming ? (
          <>
            <p>
              {state === 'UPCOMING'
                ? 'Xóa hẳn vùng này? Không lấy lại được.'
                : 'Cho hết cấm sau hôm nay? Từ ngày mai khách đặt bay ở đây được.'}
            </p>
            <button
              type="button"
              className="button button-danger"
              autoFocus
              onClick={() => {
                setConfirming(false);
                if (state === 'UPCOMING') onDelete();
                else onEnd();
              }}
            >
              {state === 'UPCOMING' ? 'Xóa vùng' : 'Kết thúc vùng cấm'}
            </button>
            <button type="button" className="button button-quiet" onClick={() => setConfirming(false)}>
              Quay lại
            </button>
          </>
        ) : (
          <>
            <Link to={editTo} className="button button-main">
              Sửa vùng
            </Link>
            {(canEnd || state === 'UPCOMING') && (
              <button type="button" className="button button-quiet" onClick={() => setConfirming(true)}>
                {state === 'UPCOMING' ? 'Xóa vùng' : 'Kết thúc sớm'}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export function BlockedOrders({ orders, empty }: { orders: Order[]; empty: string }) {
  if (orders.length === 0) return <p className="quiet">{empty}</p>;
  return (
    <>
      <p data-tone="bad">{orders.length} hợp đồng có ngày bay trong thời gian cấm, cần dời lịch hoặc hủy.</p>
      <ul>
        {orders.map((o) => (
          <li key={o.id}>
            <Link to={`/hop-dong/${o.id}`} className="text-link">
              <b>
                {o.code}, bay {formatDate(o.flightDate)}
              </b>
            </Link>
            <small>{o.gardenName}</small>
            <small>
              {ORDER_STATE_LABEL[o.state]}
              {o.assignment && `, ${o.assignment.partnerName}`}
            </small>
          </li>
        ))}
      </ul>
    </>
  );
}
