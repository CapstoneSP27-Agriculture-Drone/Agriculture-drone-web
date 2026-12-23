import { ArrowLeft } from 'lucide-react';
import { lazy, Suspense, useId, useState, type SubmitEvent } from 'react';
import { Link } from 'react-router';

import { Expiry, Stars, StateTag } from './DronePage';
import {
  approvalBlockers,
  approveDrone,
  averageStars,
  CROP_LABEL,
  formatDate,
  formatNumber,
  LICENSE_LABEL,
  rejectDrone,
  reviewCount,
  reviewCrop,
  STATE_LABEL,
  type CropCapability,
  type CropType,
  type Drone,
} from './model';
import { updateDrone } from './store';

const DroneStage = lazy(() => import('./DroneStage'));

/** DAILY_WORK_HOURS, FLOWS_SPEC §4. */
const WORK_HOURS = 8;
/** Năng suất tham khảo khi duyệt, FLOWS_SPEC §9.2. Xoài chưa có số liệu. */
const REFERENCE_YIELD: Record<CropType, string | null> = {
  RICE: '30–70 ha/ngày',
  DURIAN: 'khoảng 4 ha/ngày',
  MANGO: null,
};

export function DroneDetail({ drone, today, backTo }: { drone: Drone; today: string; backTo: string }) {
  const [cropType, setCropType] = useState(
    () => (drone.crops.find((c) => c.state === 'SUBMITTED') ?? drone.crops[0]!).cropType,
  );
  const [done, setDone] = useState('');
  const crop = drone.crops.find((c) => c.cropType === cropType)!;
  const name = `${drone.brand} ${drone.modelName}`;
  const cropName = CROP_LABEL[cropType].toLowerCase();

  return (
    <section className="panel detail" aria-labelledby="detail-title">
      <Link to={backTo} className="back">
        <ArrowLeft size={18} aria-hidden />
        Danh sách drone
      </Link>

      <div className="stage">
        <Suspense fallback={<div className="stage-canvas" />}>
          <DroneStage layout={drone.layout} tankLitres={drone.tankCapacityL} name={name} />
        </Suspense>
        <SwathArc metres={crop.swathWidthM} cropName={cropName} />
      </div>

      <div className="detail-head">
        <h2 id="detail-title">{name}</h2>
        <p>{drone.serialNumber}</p>
        <StateTag state={drone.stateLabel} />
      </div>

      {drone.reviewNote && (
        <p className="note">
          {drone.stateLabel === 'DOC_REJECTED' && <b>Lý do từ chối: </b>}
          {drone.reviewNote}
        </p>
      )}

      <fieldset className="crops">
        <legend>Cây phun được</legend>
        {drone.crops.map((c) => (
          <label key={c.cropType} className="pill">
            <input
              type="radio"
              name="crop"
              checked={c.cropType === cropType}
              onChange={() => setCropType(c.cropType)}
            />
            {CROP_LABEL[c.cropType]}
            {c.state !== 'APPROVED' && <span>{STATE_LABEL[c.state].toLowerCase()}</span>}
          </label>
        ))}
      </fieldset>

      <dl className="specs">
        <div>
          <dt>Bề rộng phun</dt>
          <dd>{formatNumber(crop.swathWidthM)} m</dd>
        </div>
        <div>
          <dt>Năng suất</dt>
          <dd>{formatNumber(crop.productivityHaPerHour)} ha/giờ</dd>
        </div>
        <div>
          <dt>Bình thuốc</dt>
          <dd>{formatNumber(drone.tankCapacityL)} lít</dd>
        </div>
        <div>
          <dt>Khối lượng cất cánh</dt>
          <dd>{formatNumber(drone.maxTakeoffWeightKg)} kg</dd>
        </div>
      </dl>

      <CropNote crop={crop} />
      {drone.stateLabel === 'APPROVED' && crop.state === 'SUBMITTED' && (
        <Decision
          key={cropType}
          approveLabel={`Duyệt phun ${cropName}`}
          rejectLabel={`Từ chối phun ${cropName}`}
          onApprove={() => {
            updateDrone(drone.id, (d) => reviewCrop(d, cropType, null));
            setDone(`Đã duyệt ${name} phun ${cropName}.`);
          }}
          onReject={(reason) => {
            updateDrone(drone.id, (d) => reviewCrop(d, cropType, reason));
            setDone(`Đã từ chối ${name} phun ${cropName}.`);
          }}
        />
      )}

      <Reviews drone={drone} />

      <section className="facts">
        <h3>Giấy tờ và đối tác</h3>
        <dl>
          <dt>Đối tác</dt>
          <dd>
            {drone.partner.displayName}
            <small>{drone.partner.province}</small>
          </dd>
          <dt>Điện thoại</dt>
          <dd>{drone.partner.contactPhone}</dd>
          <dt>Giấy phép điều khiển</dt>
          <dd>
            {LICENSE_LABEL[drone.partner.licenseClass]}
            <small>Hạn {formatDate(drone.partner.licenseExpiryDate)}</small>
          </dd>
          <dt>Số đăng ký drone</dt>
          <dd>{drone.registrationNo}</dd>
          <dt>Hạn giấy đăng ký</dt>
          <dd>
            <Expiry date={drone.registrationExpiryDate} today={today} />
          </dd>
          <dt>Gửi hồ sơ</dt>
          <dd>{formatDate(drone.createdAt)}</dd>
        </dl>
      </section>

      {drone.stateLabel === 'SUBMITTED' && (
        <Decision
          sticky
          approveLabel="Duyệt drone"
          rejectLabel="Từ chối"
          blockers={approvalBlockers(drone, today)}
          onApprove={() => {
            updateDrone(drone.id, approveDrone);
            setDone(`Đã duyệt ${name} và các cây đang chờ.`);
          }}
          onReject={(reason) => {
            updateDrone(drone.id, (d) => rejectDrone(d, reason));
            setDone(`Đã từ chối ${name}.`);
          }}
        />
      )}
      <p className="done" role="status">
        {done}
      </p>
    </section>
  );
}

/** Vệt phun nhìn chếch: cung dài theo bề rộng phun, mỗi vạch là 1 mét. */
function SwathArc({ metres, cropName }: { metres: number; cropName: string }) {
  const PX_PER_METRE = 34;
  const DEPTH = 34;
  const half = (metres * PX_PER_METRE) / 2;
  const yAt = (x: number) => 8 + DEPTH * Math.sqrt(Math.max(0, 1 - (x / half) ** 2));
  const ticks = Array.from({ length: Math.floor(metres) + 1 }, (_, i) => i * PX_PER_METRE - half);
  return (
    <figure className="swath">
      <svg viewBox="-180 0 360 56" aria-hidden="true">
        <path d={`M ${-half} 8 A ${half} ${DEPTH} 0 0 0 ${half} 8`} />
        {ticks.map((x) => (
          <line key={x} x1={x} x2={x} y1={yAt(x) - 4} y2={yAt(x) + 4} />
        ))}
        {/* Tay nắm báo là drone kéo xoay được; vùng nhận thao tác kéo là khung 3D phía dưới. */}
        <g className="handle">
          <rect x="-17" y="33" width="34" height="18" rx="9" />
          <path d="M-5 38.5l-3.5 3.5 3.5 3.5M5 38.5l3.5 3.5-3.5 3.5" />
        </g>
      </svg>
      <figcaption>
        Vệt phun {formatNumber(metres)} m khi phun {cropName}
      </figcaption>
    </figure>
  );
}

function CropNote({ crop }: { crop: CropCapability }) {
  if (crop.state === 'DOC_REJECTED') {
    return (
      <p className="note">
        <b>Lý do từ chối phun {CROP_LABEL[crop.cropType].toLowerCase()}: </b>
        {crop.reviewNote}
      </p>
    );
  }
  if (crop.state !== 'SUBMITTED') return null;
  const perDay = formatNumber(crop.productivityHaPerHour * WORK_HOURS);
  const reference = REFERENCE_YIELD[crop.cropType];
  return (
    <p className="note">
      Đối tác khai tương đương {perDay} ha/ngày ({WORK_HOURS} giờ).{' '}
      {reference ? `Mức tham khảo: ${reference}.` : 'Cây này chưa có mức tham khảo.'}
    </p>
  );
}

function Reviews({ drone }: { drone: Drone }) {
  const average = averageStars(drone);
  const total = reviewCount(drone);
  return (
    <section className="reviews">
      <h3>Đánh giá của khách</h3>
      {average === null ? (
        <p className="quiet">
          {drone.completedOrders > 0
            ? `Đã phun ${drone.completedOrders} đơn, chưa khách nào đánh giá.`
            : 'Chưa phun đơn nào nên chưa có đánh giá.'}
        </p>
      ) : (
        <>
          <div className="score">
            <p>
              <Stars value={average} />
              <small>
                {total} đánh giá từ {drone.completedOrders} đơn
              </small>
            </p>
            <ul aria-label="Số lượt theo từng mức sao">
              {drone.starCounts.map((count, i) => (
                <li key={i}>
                  <span>{5 - i} sao</span>
                  <span className="bar" aria-hidden="true">
                    <i style={{ transform: `scaleX(${count / total})` }} />
                  </span>
                  <span>{count}</span>
                </li>
              ))}
            </ul>
          </div>
          <ul className="comments">
            {drone.latestReviews.map((r) => (
              <li key={r.id}>
                <p>{r.comment}</p>
                <small>
                  {r.customer}, {r.stars} sao, phun {CROP_LABEL[r.cropType].toLowerCase()} ngày {formatDate(r.createdAt)}
                </small>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

interface DecisionProps {
  approveLabel: string;
  rejectLabel: string;
  blockers?: string[];
  sticky?: boolean;
  onApprove: () => void;
  onReject: (reason: string) => void;
}

function Decision({ approveLabel, rejectLabel, blockers = [], sticky = false, onApprove, onReject }: DecisionProps) {
  const [rejecting, setRejecting] = useState(false);
  const [missing, setMissing] = useState(false);
  const id = useId();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const field = event.currentTarget.elements.namedItem('reason') as HTMLTextAreaElement;
    const reason = field.value.trim();
    if (!reason) {
      setMissing(true);
      field.focus();
      return;
    }
    onReject(reason);
  }

  if (rejecting) {
    return (
      <form className="decision" data-sticky={sticky} onSubmit={submit} noValidate>
        <label htmlFor={id}>Lý do từ chối</label>
        <textarea
          id={id}
          name="reason"
          rows={3}
          maxLength={1000}
          autoFocus
          aria-invalid={missing}
          aria-describedby={`${id}-help`}
          onChange={() => setMissing(false)}
        />
        <p id={`${id}-help`} data-tone={missing ? 'bad' : undefined}>
          {missing ? 'Cần nhập lý do để đối tác biết phải sửa gì.' : 'Đối tác đọc lý do này để sửa và gửi lại hồ sơ.'}
        </p>
        <div className="decision-buttons">
          <button type="submit" className="button button-danger">
            {rejectLabel}
          </button>
          <button type="button" className="button button-quiet" onClick={() => setRejecting(false)}>
            Quay lại
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="decision" data-sticky={sticky}>
      {blockers.length > 0 && (
        <ul id={`${id}-block`} data-tone="bad">
          {blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}
      <div className="decision-buttons">
        <button
          type="button"
          className="button button-main"
          disabled={blockers.length > 0}
          aria-describedby={blockers.length > 0 ? `${id}-block` : undefined}
          onClick={onApprove}
        >
          {approveLabel}
        </button>
        <button type="button" className="button button-quiet" onClick={() => setRejecting(true)}>
          {rejectLabel}
        </button>
      </div>
    </div>
  );
}
