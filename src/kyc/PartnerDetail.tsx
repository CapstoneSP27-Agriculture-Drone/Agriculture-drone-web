import { ArrowLeft } from 'lucide-react';
import { lazy, Suspense, useCallback, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';

import { formatDate, formatNumber } from '../drones/model';
import type { PartnerDrone, PartnerLicense, PartnerSubmissionDetail } from './api';
import { DetailLoading, type ListUrl } from './DetailLoading';
import { ReviewResult } from './KycDetail';
import { KycPhoto, PublicPhoto } from './KycPhoto';
import {
  droneBlockers,
  DRONE_STATUS_LABEL,
  formatDateTime,
  KYC_PATH,
  LICENSE_CLASS_LABEL,
  OPERATIONAL_LABEL,
  PARTNER_TYPE_LABEL,
  partnerBlockers,
  STATUS_LABEL,
} from './model';
import { ReviewBox } from './ReviewBox';
import { kycApi } from './session';
import { StatusTag } from './SubmissionList';
import { useLoad } from './useLoad';

const PartnerMap = lazy(() => import('./PartnerMap'));

export function PartnerDetail({ partnerId, listUrl }: { partnerId: string; listUrl: ListUrl }) {
  const navigate = useNavigate();
  const load = useCallback(() => kycApi.partner(partnerId), [partnerId]);
  const { data: partner, error, loading, attempt, reload, replace } = useLoad(load);
  const [notice, setNotice] = useState('');
  const [done, setDone] = useState('');

  if (loading || !partner) {
    return <DetailLoading loading={loading} error={error} listUrl={listUrl} onRetry={reload} />;
  }

  // Ở lại trang sau khi duyệt vì còn các drone. Phản hồi chứa mọi version mới nên thay toàn bộ dữ liệu.
  const finish = (what: string) => (next: PartnerSubmissionDetail, decision: 'APPROVED' | 'REJECTED') => {
    setNotice('');
    setDone(`${decision === 'APPROVED' ? 'Đã duyệt' : 'Đã từ chối'} ${what}.`);
    replace(next);
  };
  const stale = (text: string) => {
    setDone('');
    setNotice(text);
    reload();
  };
  const leave = (problem: string) => void navigate(listUrl, { state: { problem } });

  const { license } = partner;
  const profile = `hồ sơ của ${partner.displayName}`;

  return (
    <div className="kyc-detail" key={attempt}>
      <section className="panel kyc-photos" aria-labelledby="kyc-name">
        <Link to={listUrl} className="kyc-back">
          <ArrowLeft size={18} aria-hidden />
          Danh sách hồ sơ
        </Link>
        <div className="kyc-top">
          <h1 id="kyc-name">{partner.displayName}</h1>
          <StatusTag status={partner.verificationStatus} />
        </div>
        <p className="done" role="status">
          {done}
        </p>
        {notice && (
          <p className="note" role="alert" data-tone="warn">
            {notice}
          </p>
        )}

        <section className="kyc-block">
          <h2>Giấy phép bay</h2>
          {license ? <License license={license} /> : <p data-tone="bad">Đối tác chưa nộp giấy phép bay.</p>}
        </section>

        <section className="kyc-block">
          <h2>Khu vực phục vụ</h2>
          {partner.baseLat !== null && partner.baseLng !== null ? (
            <>
              <p className="quiet">
                Bán kính {formatNumber(partner.serviceRadiusKm)} km quanh {partner.addressText ?? partner.province ?? 'điểm xuất phát'}
              </p>
              <Suspense fallback={<div className="kyc-map zone-map" />}>
                <PartnerMap
                  lat={partner.baseLat}
                  lng={partner.baseLng}
                  radiusKm={partner.serviceRadiusKm}
                  geojson={partner.serviceAreaGeojson}
                />
              </Suspense>
            </>
          ) : (
            <p data-tone="bad">Hồ sơ thiếu tọa độ khu vực phục vụ.</p>
          )}
        </section>

        <section className="kyc-block">
          <h2>Drone ({partner.drones.length})</h2>
          {partner.drones.length === 0 && <p className="quiet">Đối tác chưa khai drone nào.</p>}
          {partner.drones.map(({ version, info }) => (
            <DroneCard key={info.id} drone={info}>
              {info.reviewStatus === 'PENDING' && (
                <ReviewBox
                  key={version}
                  subject={`drone ${info.brand} ${info.modelName}`}
                  approveNote="Đối tác sẽ nhận thông báo. Sau khi duyệt, không đổi lại kết quả được trên trang này."
                  blockers={droneBlockers(info)}
                  version={version}
                  submit={(body) => kycApi.reviewDrone(partner.partnerId, info.id, body)}
                  onDone={finish(`drone ${info.brand} ${info.modelName}`)}
                  onStale={stale}
                  onLeave={leave}
                />
              )}
            </DroneCard>
          ))}
        </section>
      </section>

      <section className="panel detail kyc-side" aria-label="Thông tin và kết quả duyệt">
        <div className="facts">
          <h3>Thông tin đối tác</h3>
          <dl>
            <dt>Người đại diện</dt>
            <dd>{partner.fullName ?? 'Chưa có'}</dd>
            <dt>Loại</dt>
            <dd>{PARTNER_TYPE_LABEL[partner.partnerType]}</dd>
            <dt>Ngày sinh</dt>
            <dd>{partner.dateOfBirth ? formatDate(partner.dateOfBirth) : 'Chưa có'}</dd>
            <dt>Điện thoại</dt>
            <dd>{partner.contactPhone}</dd>
            <dt>Email</dt>
            <dd>{partner.email ?? 'Chưa có'}</dd>
            <dt>Địa chỉ</dt>
            <dd>{[partner.addressText, partner.province].filter(Boolean).join(', ') || 'Chưa có'}</dd>
            <dt>Hoạt động</dt>
            <dd>{OPERATIONAL_LABEL[partner.operationalStatus]}</dd>
            <dt>Cập nhật lúc</dt>
            <dd>{formatDateTime(partner.updatedAt)}</dd>
            <dt>Hồ sơ KYC</dt>
            <dd>
              {partner.kycStatus === 'UNSUBMITTED' ? (
                STATUS_LABEL.UNSUBMITTED
              ) : (
                <Link to={`${KYC_PATH}/${partner.partnerId}`} className="kyc-link">
                  {STATUS_LABEL[partner.kycStatus]}, mở hồ sơ
                </Link>
              )}
            </dd>
          </dl>
        </div>

        {partner.verificationStatus === 'PENDING' ? (
          <ReviewBox
            key={partner.version}
            sticky
            subject={profile}
            approveNote="Giấy phép bay được duyệt cùng hồ sơ. Các drone phải duyệt riêng từng chiếc."
            warning={
              partner.operationalStatus === 'SUSPENDED'
                ? 'Đối tác đang bị tạm ngưng. Duyệt hồ sơ sẽ mở lại hoạt động.'
                : undefined
            }
            checks={
              license
                ? [
                    { id: 'photo', label: 'Ảnh giấy phép rõ' },
                    { id: 'name', label: 'Tên khớp', value: partner.fullName ?? 'Chưa có' },
                    { id: 'number', label: 'Số giấy phép khớp', value: license.documentNo ?? 'Chưa có' },
                    {
                      id: 'expiry',
                      label: 'Giấy phép còn hạn',
                      value: license.expiryDate ? formatDate(license.expiryDate) : 'Không ghi ngày hết hạn',
                    },
                  ]
                : []
            }
            blockers={partnerBlockers(partner)}
            version={partner.version}
            submit={(body) => kycApi.reviewPartner(partner.partnerId, body)}
            onDone={finish(profile)}
            onStale={stale}
            onLeave={leave}
          />
        ) : (
          <ReviewResult submission={partner} rejected={partner.verificationStatus === 'REJECTED'} />
        )}
      </section>
    </div>
  );
}

function License({ license }: { license: PartnerLicense }) {
  return (
    <div className="kyc-pair">
      <KycPhoto label="Ảnh giấy phép" photoKey={license.storageKey} />
      <dl className="kyc-facts">
        <dt>Số giấy phép</dt>
        <dd>{license.documentNo ?? 'Chưa có'}</dd>
        <dt>Hạng</dt>
        <dd>{license.licenseClass ? LICENSE_CLASS_LABEL[license.licenseClass] : 'Chưa có'}</dd>
        <dt>Nơi cấp</dt>
        <dd>{license.issuingAuthority ?? 'Chưa có'}</dd>
        <dt>Ngày cấp</dt>
        <dd>{license.issuedDate ? formatDate(license.issuedDate) : 'Chưa có'}</dd>
        <dt>Ngày hết hạn</dt>
        <dd>
          <Expiry date={license.expiryDate} doc={license} />
        </dd>
        <dt>Kết quả duyệt</dt>
        <dd>
          {license.reviewStatus === 'EXPIRED' ? 'Đã hết hạn' : STATUS_LABEL[license.reviewStatus]}
          {license.reviewNote && <small>{license.reviewNote}</small>}
        </dd>
      </dl>
    </div>
  );
}

function DroneCard({ drone, children }: { drone: PartnerDrone; children: ReactNode }) {
  const amount = (value: number | null, unit: string) => (value === null ? 'Chưa có' : `${formatNumber(value)} ${unit}`);
  return (
    <article className="kyc-drone">
      <div className="kyc-top">
        <h3>
          {drone.brand} {drone.modelName}
          {drone.nickname && <small>{drone.nickname}</small>}
        </h3>
        <StatusTag status={drone.reviewStatus} />
      </div>
      <div className="kyc-pair">
        <PublicPhoto label="Ảnh drone" url={drone.imageUrl} />
        <KycPhoto label="Giấy đăng ký" photoKey={drone.registrationDocKey} />
      </div>
      <dl className="kyc-facts">
        <dt>Số serial</dt>
        <dd>{drone.serialNumber}</dd>
        <dt>Số đăng ký</dt>
        <dd>{drone.registrationNo ?? 'Chưa có'}</dd>
        <dt>Hạn đăng ký</dt>
        <dd>
          <Expiry date={drone.registrationExpiryDate} doc={drone} />
        </dd>
        <dt>Tình trạng máy</dt>
        <dd>{DRONE_STATUS_LABEL[drone.status]}</dd>
        <dt>Khối lượng cất cánh</dt>
        <dd>{amount(drone.maxTakeoffWeightKg, 'kg')}</dd>
        <dt>Bình thuốc</dt>
        <dd>{amount(drone.tankCapacityL, 'lít')}</dd>
        <dt>Bề rộng phun</dt>
        <dd>{amount(drone.swathWidthM, 'm')}</dd>
        <dt>Năng suất</dt>
        <dd>{amount(drone.productivityHaPerHour, 'ha/giờ')}</dd>
      </dl>
      {drone.reviewStatus !== 'PENDING' && drone.reviewNote && (
        <p className="note">
          <b>{drone.reviewStatus === 'REJECTED' ? 'Lý do từ chối: ' : 'Ghi chú: '}</b>
          {drone.reviewNote}
        </p>
      )}
      {children}
    </article>
  );
}

/** Dùng cờ của backend, không tự so ngày: `daysUntilExpiry` là -1 cả khi giấy không ghi hạn. */
function Expiry({ date, doc }: {
  date: string | null;
  doc: { expired: boolean; expiringSoon: boolean; daysUntilExpiry: number };
}) {
  if (!date) return 'Không ghi';
  return (
    <>
      {formatDate(date)}
      {doc.expired ? (
        <small data-tone="bad">Đã hết hạn</small>
      ) : (
        doc.expiringSoon && <small data-tone="warn">Còn {doc.daysUntilExpiry} ngày</small>
      )}
    </>
  );
}
