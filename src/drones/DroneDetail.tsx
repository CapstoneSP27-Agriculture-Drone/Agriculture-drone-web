import { ArrowLeft } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router';

import { Decision } from '../app/Decision';
import { PrivateImage } from '../app/parts';
import { Expiry, Stars, StateTag } from './DronePage';
import {
  approvalBlockers,
  averageStars,
  CROP_LABEL,
  formatDate,
  formatNumber,
  LICENSE_LABEL,
  reviewCount,
  STATE_LABEL,
  type CropCapability,
  type CropType,
  type Drone,
} from './model';
import { useDroneActions } from './store';

const DroneStage = lazy(() => import('./DroneStage'));

/** DAILY_WORK_HOURS, FLOWS_SPEC §4. */
const WORK_HOURS = 8;
/** Năng suất tham khảo khi duyệt, FLOWS_SPEC §9.2. Xoài chưa có số liệu. */
const REFERENCE_YIELD: Record<CropType, string | null> = {
  RICE: '30–70 ha/ngày',
  DURIAN: 'khoảng 4 ha/ngày',
  MANGO: 'khoảng 7 ha/ngày',
};

export function DroneDetail({ drone, today, backTo }: { drone: Drone; today: string; backTo: string }) {
  const [cropType, setCropType] = useState(
    () => (drone.crops.find((c) => c.state === 'SUBMITTED') ?? drone.crops[0])?.cropType,
  );
  const [excludedCrops, setExcludedCrops] = useState<Partial<Record<CropType, string>>>({});
  const actions = useDroneActions();
  const [done, setDone] = useState('');
  const crop = drone.crops.find((c) => c.cropType === cropType);
  const { swathWidthM, productivityHaPerHour } = crop ?? drone;
  const name = `${drone.brand} ${drone.modelName}`;
  const cropName = crop && CROP_LABEL[crop.cropType].toLowerCase();

  const pendingCrops = drone.crops.filter((c) => c.state === 'SUBMITTED');
  const toggleExcludedCrop = (ct: CropType) => {
    setExcludedCrops((prev) => {
      const next = { ...prev };
      if (ct in next) {
        delete next[ct];
      } else {
        next[ct] = '';
      }
      return next;
    });
  };
  const rejectedCropsPayload = Object.entries(excludedCrops).map(([ct, reason]) => ({
    cropType: ct as CropType,
    reason: (reason ?? '').trim(),
  }));
  const cropDecisionBlockers: string[] = [];
  if (drone.stateLabel === 'SUBMITTED' && pendingCrops.length > 0) {
    if (rejectedCropsPayload.length >= pendingCrops.length) {
      cropDecisionBlockers.push('Đã bỏ tick tất cả cây trồng. Hãy chọn Từ chối drone.');
    } else if (rejectedCropsPayload.some((r) => !r.reason)) {
      cropDecisionBlockers.push('Mỗi loại cây bị bỏ tick đều phải nhập lý do.');
    }
  }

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
        <SwathArc metres={swathWidthM} cropName={cropName} />
      </div>

      <div className="detail-head">
        <h2 id="detail-title">{name}</h2>
        <p>{drone.serialNumber}</p>
        <StateTag state={drone.stateLabel} />
      </div>

      {drone.inactiveReason === 'REGISTRATION_EXPIRED' && (
        <p className="note">
          <b>Hết giấy phép: </b>
          Giấy đăng ký đã hết hạn, drone đang tạm ngừng nhận đơn cho tới khi giấy mới được duyệt.
        </p>
      )}

      {drone.reviewNote && (
        <p className="note">
          {drone.stateLabel === 'DOC_REJECTED' && <b>Lý do từ chối: </b>}
          {drone.reviewNote}
        </p>
      )}

      {drone.crops.length > 0 && (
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
      )}

      <dl className="specs">
        <div>
          <dt>Bề rộng phun</dt>
          <dd>{formatNumber(swathWidthM)} m</dd>
        </div>
        <div>
          <dt>Năng suất</dt>
          <dd>{formatNumber(productivityHaPerHour)} ha/giờ</dd>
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

      {crop && <CropNote crop={crop} />}
      {drone.stateLabel === 'APPROVED' && crop?.state === 'SUBMITTED' && (
        <Decision
          key={cropType}
          approveLabel={`Duyệt phun ${cropName}`}
          rejectLabel={`Từ chối phun ${cropName}`}
          onApprove={async () => {
            await actions.reviewCrop(drone.id, crop.cropType, null);
            setDone(`Đã duyệt ${name} phun ${cropName}.`);
          }}
          onReject={async (reason) => {
            await actions.reviewCrop(drone.id, crop.cropType, reason);
            setDone(`Đã từ chối ${name} phun ${cropName}.`);
          }}
        />
      )}

      {drone.completedOrders !== null && <Reviews drone={drone} orders={drone.completedOrders} />}

      <section className="facts">
        <h3>Giấy tờ và phi công</h3>
        <dl>
          <dt>Phi công</dt>
          <dd>
            <Link to={`/phi-cong/${drone.partner.id}`} className="text-link">
              {drone.partner.displayName}
            </Link>
            <small>{drone.partner.province}</small>
          </dd>
          <dt>Điện thoại</dt>
          <dd>{drone.partner.contactPhone}</dd>
          <dt>Giấy phép điều khiển</dt>
          <dd>
            {drone.partner.licenseClass ? LICENSE_LABEL[drone.partner.licenseClass] : 'Chưa nộp'}
            {drone.partner.licenseExpiryDate && <small>Hạn {formatDate(drone.partner.licenseExpiryDate)}</small>}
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
        <div className="documents">
          {drone.imageUrl && (
            <figure className="document">
              <a href={drone.imageUrl} target="_blank" rel="noreferrer">
                <img src={drone.imageUrl} alt={`Ảnh ${name} phi công gửi, bấm để mở cỡ lớn`} loading="lazy" />
              </a>
              <figcaption>Ảnh drone</figcaption>
            </figure>
          )}
          <PrivateImage storageKey={drone.registrationDocKey} label="Giấy đăng ký" />
        </div>
      </section>

      {drone.pendingRegistration?.state === 'SUBMITTED' && (
        <section className="facts">
          <h3>Giấy đăng ký gia hạn đang chờ duyệt</h3>
          <dl>
            <dt>Số đăng ký mới</dt>
            <dd>{drone.pendingRegistration.registrationNo || '—'}</dd>
            <dt>Hạn mới</dt>
            <dd>
              {drone.pendingRegistration.registrationExpiryDate
                ? formatDate(drone.pendingRegistration.registrationExpiryDate)
                : '—'}
            </dd>
          </dl>
          <div className="documents">
            <PrivateImage
              storageKey={drone.pendingRegistration.registrationDocKey}
              label="Giấy đăng ký mới"
            />
          </div>
          <Decision
            approveLabel="Duyệt giấy mới"
            rejectLabel="Từ chối giấy mới"
            onApprove={async () => {
              await actions.reviewRegistration(drone.id, { decision: 'APPROVED' });
              setDone(`Đã duyệt giấy đăng ký mới cho ${name}.`);
            }}
            onReject={async (reason) => {
              await actions.reviewRegistration(drone.id, { decision: 'REJECTED', reason });
              setDone(`Đã từ chối giấy đăng ký mới của ${name}.`);
            }}
          />
        </section>
      )}

      {drone.stateLabel === 'SUBMITTED' && pendingCrops.length > 0 && (
        <section className="facts">
          <h3>Kiểm duyệt cây nhận phun trước khi duyệt drone</h3>
          {pendingCrops.map((c) => {
            const excluded = c.cropType in excludedCrops;
            return (
              <div key={c.cropType} style={{ marginBottom: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={!excluded}
                    onChange={() => toggleExcludedCrop(c.cropType)}
                  />
                  <span>
                    <b>{CROP_LABEL[c.cropType]}</b> — {formatNumber(c.productivityHaPerHour)} ha/giờ
                    {c.hoursPerHa != null ? ` (~${formatNumber(c.hoursPerHa, 2)} giờ/ha)` : ''}
                  </span>
                </label>
                {excluded && (
                  <input
                    type="text"
                    placeholder={`Nhập lý do không duyệt phun ${CROP_LABEL[c.cropType].toLowerCase()}...`}
                    value={excludedCrops[c.cropType] ?? ''}
                    onChange={(e) =>
                      setExcludedCrops((prev) => ({ ...prev, [c.cropType]: e.target.value }))
                    }
                    style={{ marginTop: 6, width: '100%' }}
                  />
                )}
              </div>
            );
          })}
        </section>
      )}

      {drone.stateLabel === 'SUBMITTED' && (
        <Decision
          sticky
          approveLabel="Duyệt drone"
          rejectLabel="Từ chối"
          blockers={[...approvalBlockers(drone, today), ...cropDecisionBlockers]}
          onApprove={async () => {
            await actions.review(drone.id, {
              decision: 'APPROVED',
              ...(rejectedCropsPayload.length > 0 ? { rejectedCrops: rejectedCropsPayload } : {}),
            });
            setDone(drone.crops.length > 0 ? `Đã duyệt ${name} và các cây được chọn.` : `Đã duyệt ${name}.`);
          }}
          onReject={async (reason) => {
            await actions.review(drone.id, { decision: 'REJECTED', reason });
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
function SwathArc({ metres, cropName }: { metres: number; cropName: string | undefined }) {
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
        Vệt phun {formatNumber(metres)} m{cropName && ` khi phun ${cropName}`}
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
      Phi công khai tương đương {perDay} ha/ngày ({WORK_HOURS} giờ).{' '}
      {reference ? `Mức tham khảo: ${reference}.` : 'Cây này chưa có mức tham khảo.'}
    </p>
  );
}

function Reviews({ drone, orders }: { drone: Drone; orders: number }) {
  const average = averageStars(drone);
  const total = reviewCount(drone);
  return (
    <section className="reviews">
      <h3>Đánh giá của khách</h3>
      {average === null ? (
        <p className="quiet">
          {orders > 0 ? `Đã phun ${orders} đơn, chưa khách nào đánh giá.` : 'Chưa phun đơn nào nên chưa có đánh giá.'}
        </p>
      ) : (
        <>
          <div className="score">
            <p>
              <Stars value={average} />
              <small>
                {total} đánh giá từ {orders} đơn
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
                  {r.customer}, {r.stars} sao, phun {CROP_LABEL[r.cropType].toLowerCase()} ngày{' '}
                  {formatDate(r.createdAt)}
                </small>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
