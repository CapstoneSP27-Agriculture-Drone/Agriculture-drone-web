import { lazy, Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router';

import { Decision } from '../app/Decision';
import { PrivateImage } from '../app/parts';
import { CROP_LABEL, formatDate, formatDateTime, formatNumber } from '../drones/model';
import { ORDER_STATE_LABEL, type Order } from '../orders/model';
import { useSettings } from '../settings/store';
import { BackLink } from '../users/UserDetail';
import { contains, isActiveOn, type NoFlyZone } from '../zones/model';
import { GardenTag } from './GardenPage';
import { areaGapText, gardenBlockers, isAreaOff, photosInside, zonesOver, type Garden } from './model';
import { reviewGarden } from './store';

const GardenMap = lazy(() => import('./GardenMap'));

interface Props {
  garden: Garden;
  zones: NoFlyZone[];
  orders: Order[];
  today: string;
  backTo: { pathname: string; search: string };
}

export function GardenDetail({ garden, zones, orders, today, backTo }: Props) {
  const { params } = useSettings();
  const [done, setDone] = useState('');
  const touching = useMemo(() => zonesOver(garden, zones, today), [garden, zones, today]);
  const upcoming = touching.filter((z) => !isActiveOn(z, today));

  return (
    <section className="panel detail" aria-labelledby="detail-title">
      <BackLink to={backTo} />
      <div className="stage garden-map zone-map">
        <Suspense fallback={<p className="map-loading">Đang tải bản đồ</p>}>
          <GardenMap garden={garden} zones={touching} today={today} />
        </Suspense>
      </div>

      <div className="detail-head">
        <h2 id="detail-title">{garden.name}</h2>
        <p>{garden.address}</p>
        <GardenTag state={garden.state} />
      </div>

      {garden.state === 'REJECTED' && garden.reviewNote && (
        <p className="note">
          <b>Lý do từ chối: </b>
          {garden.reviewNote}
        </p>
      )}

      <dl className="specs">
        <div>
          <dt>Đo từ ranh</dt>
          <dd>{formatNumber(garden.areaHa)} ha</dd>
        </div>
        <div>
          <dt>Khách khai</dt>
          <dd>{formatNumber(garden.declaredAreaHa)} ha</dd>
        </div>
      </dl>
      {isAreaOff(garden, params) && (
        <p className="note" data-tone="warn">
          {areaGapText(garden)}. Vẫn duyệt được, nhưng nên xem lại ranh vì tiền tính theo số đo.
        </p>
      )}
      {upcoming.map((z) => (
        <p key={z.id} className="note" data-tone="warn">
          Sắp có vùng cấm {z.name} từ {formatDate(z.validFrom)}
          {z.validTo && ` đến ${formatDate(z.validTo)}`}. Khách không đặt được ngày bay trong thời gian này.
        </p>
      ))}

      <section className="facts">
        <h3>Thông tin vườn</h3>
        <dl>
          <dt>Khách</dt>
          <dd>
            <Link to={`/nguoi-dung/thong-tin-ca-nhan/${garden.customerId}`} className="text-link">
              {garden.owner}
            </Link>
            <small>{garden.ownerPhone}</small>
          </dd>
          <dt>Loại cây</dt>
          <dd>{CROP_LABEL[garden.cropType]}</dd>
          <dt>Địa hình</dt>
          <dd>{garden.difficultTerrain ? 'Khó, có phụ phí' : 'Bình thường'}</dd>
          <dt>Gửi duyệt</dt>
          <dd>{formatDateTime(garden.submittedAt)}</dd>
        </dl>
      </section>

      <section className="facts">
        <h3>
          Ảnh chụp tại vườn, {photosInside(garden).length} trên {garden.photos.length} trong ranh
        </h3>
        <div className="documents">
          {garden.photos.map((p, i) => (
            <PrivateImage
              key={p.id}
              storageKey={p.fileKey}
              label={`Ảnh ${i + 1}, ${contains(garden.ring, p.at) ? 'trong ranh' : 'ngoài ranh'}, ${formatDateTime(p.takenAt)}`}
            />
          ))}
        </div>
      </section>

      {garden.state === 'APPROVED' && (
        <section className="facts">
          <h3>Hợp đồng ở vườn này</h3>
          <OrderLinks orders={orders} />
        </section>
      )}

      {garden.state === 'PENDING_REVIEW' && (
        <Decision
          sticky
          approveLabel="Duyệt vườn"
          rejectLabel="Từ chối"
          blockers={gardenBlockers(garden, zones, params, today)}
          onApprove={async () => {
            await reviewGarden(garden.id, null);
            setDone(`Đã duyệt ${garden.name}. Khách tạo hợp đồng được rồi.`);
          }}
          onReject={async (reason) => {
            await reviewGarden(garden.id, reason);
            setDone(`Đã từ chối ${garden.name}.`);
          }}
        />
      )}
      <p className="done" role="status">
        {done}
      </p>
    </section>
  );
}

export function OrderLinks({ orders }: { orders: Order[] }) {
  if (orders.length === 0) return <p className="quiet">Chưa có hợp đồng nào.</p>;
  return (
    <ul className="own-drones">
      {orders.map((o) => (
        <li key={o.id}>
          <Link to={`/hop-dong/${o.id}`}>
            <b>{o.code}</b>
            <small>Bay {formatDate(o.flightDate)}</small>
          </Link>
          <small>{ORDER_STATE_LABEL[o.state]}</small>
        </li>
      ))}
    </ul>
  );
}
