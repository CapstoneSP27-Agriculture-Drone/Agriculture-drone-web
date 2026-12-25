import { useState } from 'react';

import { Field } from '../app/Field';
import { formatNumber } from '../drones/model';
import { formatMoney, quoteFor } from '../orders/pricing';
import { ratesOf, toValue, type Settings } from './model';

/** Thử tính một hợp đồng bằng bảng giá đang sửa, để thấy ngay giá mới ra bao nhiêu trước khi lưu. */
export function QuotePreview({ settings, stale }: { settings: Settings; stale: boolean }) {
  const [cropType, setCropType] = useState(settings.crops[0]!.cropType);
  const [area, setArea] = useState('5');
  const [distance, setDistance] = useState('20');
  const [hard, setHard] = useState(false);

  const crop = settings.crops.find((c) => c.cropType === cropType) ?? settings.crops[0]!;
  const areaHa = toValue(area, 'decimal');
  const distanceKm = toValue(distance, 'decimal');
  const ready = areaHa > 0 && distanceKm >= 0;
  const quote = ready ? quoteFor({ areaHa, distanceKm, difficultTerrain: hard }, ratesOf(settings.params, crop)) : null;
  const commission = quote ? Math.round(quote.total * settings.params.commissionRate) : 0;

  return (
    <section className="preview" aria-labelledby="preview-title">
      <h2 id="preview-title">Thử tính một hợp đồng</h2>
      <fieldset className="crops">
        <legend className="sr-only">Loại cây</legend>
        {settings.crops.map((c) => (
          <label key={c.cropType} className="pill">
            <input type="radio" name="preview-crop" checked={c === crop} onChange={() => setCropType(c.cropType)} />
            {c.name}
          </label>
        ))}
      </fieldset>
      <div className="pair">
        <Field label="Diện tích (ha)">
          {(props) => <input {...props} type="text" inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} />}
        </Field>
        <Field label="Cách phi công (km)">
          {(props) => <input {...props} type="text" inputMode="decimal" value={distance} onChange={(e) => setDistance(e.target.value)} />}
        </Field>
      </div>
      <label className="check">
        <input type="checkbox" checked={hard} onChange={(e) => setHard(e.target.checked)} />
        Địa hình khó
      </label>

      {!quote ? (
        <p className="quiet">Nhập diện tích và khoảng cách để tính.</p>
      ) : (
        <>
          <p className="preview-total">
            <small>Khách trả</small>
            {formatMoney(quote.total)}
          </p>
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
            <dt className="money-sum">Đặt cọc trước</dt>
            <dd className="money-sum">{formatMoney(quote.deposit)}</dd>
            <dt>Hoa hồng của sàn, {formatNumber(settings.params.commissionRate * 100)}%</dt>
            <dd>{formatMoney(commission)}</dd>
            <dt>Phi công nhận</dt>
            <dd>{formatMoney(quote.total - commission)}</dd>
          </dl>
          <p className="quiet preview-note">
            {stale ? 'Có ô chưa hợp lệ nên đang tính theo giá đã lưu.' : 'Chưa gồm thuốc do khách tự chuẩn bị và chênh lệch quãng đường bay thực tế.'}
          </p>
        </>
      )}
    </section>
  );
}
