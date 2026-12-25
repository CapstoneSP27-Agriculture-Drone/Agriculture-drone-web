import { CircleCheck, CircleX, Clock3, PowerOff, Search, Star } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';

import { LIVE } from '../api/config';
import { LoadState } from '../app/parts';
import { DroneDetail } from './DroneDetail';
import { DroneGlyph } from './DroneGlyph';
import {
  averageStars,
  CROP_LABEL,
  daysUntil,
  EXPIRY_REMIND_DAYS,
  formatDate,
  formatNumber,
  matchesFilter,
  queryDrones,
  reviewCount,
  STATE_LABEL,
  todayInVietnam,
  type CropType,
  type Drone,
  type DroneFilter,
  type DroneSort,
  type DroneState,
} from './model';
import { useDrones } from './store';

const FILTERS: { value: DroneFilter; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'SUBMITTED', label: STATE_LABEL.SUBMITTED },
  { value: 'APPROVED', label: STATE_LABEL.APPROVED },
  { value: 'DOC_REJECTED', label: STATE_LABEL.DOC_REJECTED },
  { value: 'INACTIVE', label: STATE_LABEL.INACTIVE },
  { value: 'NEW_CROP', label: 'Có cây mới cần duyệt' },
  { value: 'EXPIRING', label: 'Giấy sắp hết hạn' },
];

const SORTS: { value: DroneSort; label: string }[] = [
  { value: 'review-first', label: 'Cần duyệt' },
  { value: 'rating-desc', label: 'Điểm cao nhất' },
  { value: 'rating-asc', label: 'Điểm thấp nhất' },
  { value: 'expiry', label: 'Hạn giấy gần nhất' },
];

/** Backend chưa có cặp drone–cây, đánh giá và số đơn: chạy thật thì ẩn đi thay vì hiện số 0 sai. */
const SHOWN_FILTERS = LIVE ? FILTERS.filter((f) => f.value !== 'NEW_CROP') : FILTERS;
const SHOWN_SORTS = LIVE ? SORTS.filter((s) => !s.value.startsWith('rating')) : SORTS;

const CROPS: CropType[] = ['RICE', 'DURIAN', 'MANGO'];

const STATE_ICON = { SUBMITTED: Clock3, APPROVED: CircleCheck, DOC_REJECTED: CircleX, INACTIVE: PowerOff };

export function StateTag({ state }: { state: DroneState }) {
  const Icon = STATE_ICON[state];
  return (
    <span className="state" data-state={state}>
      <Icon size={16} aria-hidden />
      {STATE_LABEL[state]}
    </span>
  );
}

/** Đọc một giá trị trên URL, bỏ qua giá trị lạ. */
function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export function DronePage() {
  const { data, error, refetch } = useDrones();
  if (data) return <Fleet drones={data} />;
  return (
    <div className="drone-page">
      <title>Quản lý drone | AgriDrone</title>
      <section className="panel fleet">
        <h1>Quản lý drone</h1>
        <LoadState what="drone" error={error} retry={() => void refetch()} />
      </section>
      <section className="panel detail" />
    </div>
  );
}

function Fleet({ drones }: { drones: Drone[] }) {
  const { droneId } = useParams();
  const [params, setParams] = useSearchParams();
  const today = todayInVietnam();

  const query = {
    filter: pick(
      params.get('loc'),
      SHOWN_FILTERS.map((f) => f.value),
      'ALL',
    ),
    crop: LIVE ? ('ALL' as const) : pick<CropType | 'ALL'>(params.get('cay'), CROPS, 'ALL'),
    sort: pick(
      params.get('xep'),
      SHOWN_SORTS.map((s) => s.value),
      'review-first',
    ),
    search: params.get('tim') ?? '',
  };
  const rows = queryDrones(drones, query, today);

  // Màn hình rộng luôn có sẵn một drone ở khung chi tiết, kể cả khi URL chưa chọn máy nào.
  const [firstId] = useState(() => rows[0]?.id);
  const selected = drones.find((d) => d.id === (droneId ?? firstId));

  function setParam(name: string, value: string, fallback: string) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === fallback) next.delete(name);
        else next.set(name, value);
        return next;
      },
      { replace: true },
    );
  }

  return (
    <div className="drone-page" data-chosen={droneId !== undefined}>
      <title>Quản lý drone | AgriDrone</title>
      <section className="panel fleet" aria-labelledby="fleet-title">
        <h1 id="fleet-title">
          <i>Trong hệ thống có</i>
          <b>{drones.length} drone</b>
        </h1>

        <div className="filters" role="group" aria-label="Lọc theo trạng thái">
          {SHOWN_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className="pill"
              aria-pressed={query.filter === f.value}
              onClick={() => setParam('loc', f.value, 'ALL')}
            >
              {f.label} <span>{drones.filter((d) => matchesFilter(d, f.value, today)).length}</span>
            </button>
          ))}
        </div>

        <div className="tools">
          <label className="search">
            <Search size={18} aria-hidden />
            <span className="sr-only">Tìm drone</span>
            <input
              type="search"
              placeholder="Model, serial, phi công hoặc tỉnh"
              value={query.search}
              onChange={(e) => setParam('tim', e.target.value, '')}
            />
          </label>
          {!LIVE && (
            <label className="select">
              <span>Cây</span>
              <select value={query.crop} onChange={(e) => setParam('cay', e.target.value, 'ALL')}>
                <option value="ALL">Mọi loại</option>
                {CROPS.map((c) => (
                  <option key={c} value={c}>
                    {CROP_LABEL[c]}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="select">
            <span>Xếp</span>
            <select value={query.sort} onChange={(e) => setParam('xep', e.target.value, 'review-first')}>
              {SHOWN_SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="sr-only" role="status">
          Đang hiện {rows.length} drone
        </p>
        {rows.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th scope="col">Drone</th>
                <th scope="col">Phi công</th>
                <th scope="col">Trạng thái</th>
                {!LIVE && (
                  <>
                    <th scope="col">Đánh giá</th>
                    <th scope="col" className="num cell-orders">
                      Đơn đã phun
                    </th>
                  </>
                )}
                <th scope="col">Hạn giấy đăng ký</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <DroneRow key={d.id} drone={d} today={today} selected={d === selected} search={params.toString()} />
              ))}
            </tbody>
          </table>
        ) : drones.length === 0 ? (
          <div className="no-rows">
            <p>Chưa phi công nào khai drone.</p>
          </div>
        ) : (
          <div className="no-rows">
            <p>Không có drone nào khớp với bộ lọc này.</p>
            <button type="button" className="button button-quiet" onClick={() => setParams({}, { replace: true })}>
              Bỏ hết bộ lọc
            </button>
          </div>
        )}
      </section>

      {selected ? (
        <DroneDetail key={selected.id} drone={selected} today={today} backTo={`/phi-cong/drone?${params}`} />
      ) : (
        <section className="panel detail detail-missing">
          <p>{droneId ? 'Không tìm thấy drone này.' : 'Chưa có drone nào để xem.'}</p>
          {droneId && (
            <Link to="/phi-cong/drone" className="button button-quiet">
              Về danh sách drone
            </Link>
          )}
        </section>
      )}
    </div>
  );
}

function DroneRow({
  drone,
  today,
  selected,
  search,
}: {
  drone: Drone;
  today: string;
  selected: boolean;
  search: string;
}) {
  const stars = averageStars(drone);
  const newCrops = drone.stateLabel === 'APPROVED' ? drone.crops.filter((c) => c.state === 'SUBMITTED') : [];

  return (
    <tr data-selected={selected}>
      <th scope="row">
        <div className="cell-drone">
          <DroneGlyph layout={drone.layout} />
          <Link
            to={{ pathname: `/phi-cong/drone/${drone.id}`, search }}
            className="row-link"
            aria-current={selected ? 'true' : undefined}
          >
            {drone.brand} {drone.modelName}
          </Link>
          <small>{drone.serialNumber}</small>
        </div>
      </th>
      <td className="cell-partner">
        {drone.partner.displayName}
        <small>{drone.partner.province}</small>
      </td>
      <td className="cell-state">
        <StateTag state={drone.stateLabel} />
        {newCrops.length > 0 && (
          <small>Chờ duyệt thêm {newCrops.map((c) => CROP_LABEL[c.cropType].toLowerCase()).join(', ')}</small>
        )}
      </td>
      {!LIVE && (
        <>
          <td className="cell-stars">
            {stars === null ? (
              <small>Chưa có</small>
            ) : (
              <>
                <Stars value={stars} />
                <small>{reviewCount(drone)} lượt</small>
              </>
            )}
          </td>
          <td className="num cell-orders">{drone.completedOrders}</td>
        </>
      )}
      <td className="cell-expiry">
        <Expiry date={drone.registrationExpiryDate} today={today} />
      </td>
    </tr>
  );
}

export function Stars({ value }: { value: number }) {
  return (
    <span className="stars">
      <Star size={15} fill="currentColor" aria-hidden />
      {formatNumber(value)}
      <span className="sr-only"> trên 5 sao</span>
    </span>
  );
}

export function Expiry({ date, today }: { date: string; today: string }) {
  const days = daysUntil(date, today);
  return (
    <>
      {formatDate(date)}
      {days < 0 && <small data-tone="bad">Quá hạn {-days} ngày</small>}
      {days >= 0 && days <= EXPIRY_REMIND_DAYS && <small data-tone="warn">Còn {days} ngày</small>}
    </>
  );
}
