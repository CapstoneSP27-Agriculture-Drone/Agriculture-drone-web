import { useState, type FormEvent } from 'react';

import { errorText } from '../api/client';
import { settleOrderEarly } from './store';

interface Props {
  orderId: string;
  measuredAreaHa: number;
  initialSprayedAreaHa?: number | null;
  onSettled: (summary: string) => void;
}

/** Bước 7 – 7.1 (M_Đơn Chưa Hoàn Thành v0.5): Admin xác nhận diện tích đã phun để kết thúc sớm & tùy chọn ghi vi phạm. */
export function EarlySettlementForm({ orderId, measuredAreaHa, initialSprayedAreaHa, onSettled }: Props) {
  const [areaText, setAreaText] = useState(
    initialSprayedAreaHa != null && initialSprayedAreaHa > 0 ? String(initialSprayedAreaHa) : '',
  );
  const [recordViolation, setRecordViolation] = useState(false);
  const [violationReason, setViolationReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const area = Number(areaText.trim());
    if (!Number.isFinite(area) || area <= 0 || area > measuredAreaHa) {
      setError(`Nhập diện tích đã phun hợp lệ (> 0 và <= ${measuredAreaHa} ha).`);
      return;
    }
    if (recordViolation && !violationReason.trim()) {
      setError('Vui lòng nhập lý do khi ghi vi phạm cho phi công.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await settleOrderEarly(orderId, {
        confirmedSprayedAreaHa: area,
        recordViolation,
        violationReason: recordViolation ? violationReason.trim() : null,
        refundedAmount: 0,
      });
      onSettled(
        `Đã xác nhận kết thúc sớm với ${area}/${measuredAreaHa} ha${recordViolation ? ' và ghi nhận 1 vi phạm phi công' : ''}.`,
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="facts">
      <h3>Kết thúc sớm & quyết toán phần đã phun</h3>
      <form onSubmit={(e) => void handleSubmit(e)}>
        <div className="field">
          <label htmlFor={`early-area-${orderId}`}>
            Diện tích đã phun xác nhận từ ảnh nhật ký (ha, tối đa {measuredAreaHa} ha)
          </label>
          <input
            id={`early-area-${orderId}`}
            type="number"
            step="0.01"
            min="0.01"
            max={measuredAreaHa}
            value={areaText}
            onChange={(e) => setAreaText(e.target.value)}
            placeholder="Ví dụ: 3.0"
          />
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={recordViolation}
            onChange={(e) => setRecordViolation(e.target.checked)}
          />
          <span>Ghi vi phạm cho phi công (đủ 3 vi phạm / 90 ngày sẽ khóa nhận đơn 30 ngày)</span>
        </label>
        {recordViolation && (
          <div className="field">
            <label htmlFor={`early-violation-${orderId}`}>Lý do ghi vi phạm *</label>
            <input
              id={`early-violation-${orderId}`}
              type="text"
              value={violationReason}
              onChange={(e) => setViolationReason(e.target.value)}
              placeholder="Ví dụ: Không phun tiếp trong hạn 3 ngày không có lý do bất khả kháng"
            />
          </div>
        )}
        {error && (
          <p role="alert" data-tone="bad">
            {error}
          </p>
        )}
        <button type="submit" className="button button-main" disabled={busy}>
          {busy ? 'Đang tính tiền & quyết toán...' : 'Xác nhận kết thúc sớm'}
        </button>
      </form>
    </section>
  );
}
