import { ArrowLeft } from 'lucide-react';
import { useId, useState, type ReactNode, type SubmitEvent } from 'react';

import { formatNumber } from '../drones/model';
import { areaKm2, draftErrors, draftRing, type DraftErrors, type UpcomingOrder, type ZoneDraft } from './model';
import { BlockedOrders, focusOnMount } from './ZoneDetail';

interface Props {
  draft: ZoneDraft;
  isNew: boolean;
  blockedOrders: UpcomingOrder[];
  onChange: (draft: ZoneDraft) => void;
  onCancel: () => void;
  onSave: (draft: ZoneDraft) => void;
}

export function ZoneForm({ draft, isNew, blockedOrders, onChange, onCancel, onSave }: Props) {
  const [submitted, setSubmitted] = useState(false);
  const errors: DraftErrors = submitted ? draftErrors(draft) : {};
  const ring = draftRing(draft);
  const patch = (change: Partial<ZoneDraft>) => onChange({ ...draft, ...change });

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = draftErrors(draft);
    if (Object.keys(found).length === 0) {
      onSave(draft);
      return;
    }
    setSubmitted(true);
    // Đưa con trỏ tới ô sai đầu tiên theo thứ tự trên màn hình.
    const form = event.currentTarget;
    const first = (['name', 'ring', 'center', 'radiusKm', 'validFrom', 'validTo'] as const).find((key) => found[key])!;
    form.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus();
  }

  return (
    <form className="panel detail zone-panel zone-form" aria-labelledby="form-title" onSubmit={submit} noValidate>
      <button type="button" className="zone-back" onClick={onCancel}>
        <ArrowLeft size={18} aria-hidden />
        Bỏ, không lưu
      </button>
      <h1 id="form-title" tabIndex={-1} ref={focusOnMount}>
        {isNew ? 'Thêm vùng cấm' : 'Sửa vùng cấm'}
      </h1>

      <Field label="Tên vùng" error={errors.name}>
        {(props) => (
          <input {...props} data-field="name" type="text" maxLength={120} value={draft.name} onChange={(e) => patch({ name: e.target.value })} />
        )}
      </Field>

      <fieldset className="crops">
        <legend>Ranh vùng</legend>
        <label className="pill">
          <input type="radio" name="shape" checked={draft.shape === 'polygon'} onChange={() => patch({ shape: 'polygon' })} />
          Vẽ từng điểm
        </label>
        <label className="pill">
          <input type="radio" name="shape" checked={draft.shape === 'circle'} onChange={() => patch({ shape: 'circle' })} />
          Tâm và bán kính
        </label>
      </fieldset>

      {draft.shape === 'polygon' ? (
        <div className="draw">
          <p className="quiet" role="status">
            {draft.closed
              ? 'Kéo chấm để chỉnh ranh, kéo chấm nhỏ ở giữa cạnh để thêm điểm, bấm đúp vào chấm để bỏ.'
              : draft.ring.length < 3
                ? `Bấm lên bản đồ để đặt từng điểm. Đã đặt ${draft.ring.length}, cần ít nhất 3.`
                : `Đã đặt ${draft.ring.length} điểm. Bấm lại điểm đầu tiên để khép ranh.`}
          </p>
          {errors.ring && (
            <p data-tone="bad" data-field="ring" tabIndex={-1}>
              {errors.ring}
            </p>
          )}
          <div className="draw-buttons">
            {!draft.closed && (
              <>
                <button type="button" className="button button-quiet" disabled={draft.ring.length < 3} onClick={() => patch({ closed: true })}>
                  Khép ranh
                </button>
                <button
                  type="button"
                  className="button button-quiet"
                  disabled={draft.ring.length === 0}
                  onClick={() => patch({ ring: draft.ring.slice(0, -1) })}
                >
                  Bỏ điểm cuối
                </button>
              </>
            )}
            {draft.closed && (
              <button type="button" className="button button-quiet" onClick={() => patch({ ring: [], closed: false })}>
                Vẽ lại từ đầu
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="draw">
          <p className="quiet">Bấm lên bản đồ để đặt tâm, hoặc nhập tọa độ.</p>
          <div className="pair">
            <Field label="Vĩ độ" invalid={Boolean(errors.center)}>
              {(props) => (
                <input {...props} data-field="center" type="text" inputMode="decimal" value={draft.lat} onChange={(e) => patch({ lat: e.target.value })} />
              )}
            </Field>
            <Field label="Kinh độ" invalid={Boolean(errors.center)}>
              {(props) => (
                <input {...props} type="text" inputMode="decimal" value={draft.lng} onChange={(e) => patch({ lng: e.target.value })} />
              )}
            </Field>
          </div>
          {errors.center && (
            <p data-tone="bad" role="alert">
              {errors.center}
            </p>
          )}
          <Field label="Bán kính (km)" error={errors.radiusKm}>
            {(props) => (
              <input
                {...props}
                data-field="radiusKm"
                type="text"
                inputMode="decimal"
                value={draft.radiusKm}
                onChange={(e) => patch({ radiusKm: e.target.value })}
              />
            )}
          </Field>
        </div>
      )}

      <div className="pair">
        <Field label="Cấm từ ngày" error={errors.validFrom}>
          {(props) => (
            <input {...props} data-field="validFrom" type="date" value={draft.validFrom} onChange={(e) => patch({ validFrom: e.target.value })} />
          )}
        </Field>
        {!draft.permanent && (
          <Field label="Đến hết ngày" error={errors.validTo}>
            {(props) => (
              <input
                {...props}
                data-field="validTo"
                type="date"
                min={draft.validFrom}
                value={draft.validTo}
                onChange={(e) => patch({ validTo: e.target.value })}
              />
            )}
          </Field>
        )}
      </div>
      <label className="check">
        <input type="checkbox" checked={draft.permanent} onChange={(e) => patch({ permanent: e.target.checked })} />
        Cấm vĩnh viễn
      </label>

      {ring.length >= 3 && (
        <section className="zone-block">
          <h2>Nếu lưu vùng {formatNumber(areaKm2(ring))} km² này</h2>
          {draft.validFrom && (draft.permanent || draft.validTo >= draft.validFrom) ? (
            <BlockedOrders orders={blockedOrders} empty="Không hợp đồng nào bị vướng." />
          ) : (
            <p className="quiet">Chọn đủ thời hạn để xem hợp đồng nào bị vướng.</p>
          )}
        </section>
      )}

      <div className="zone-actions">
        <button type="submit" className="button button-main">
          {isNew ? 'Thêm vùng cấm' : 'Lưu thay đổi'}
        </button>
      </div>
    </form>
  );
}

interface FieldProps {
  label: string;
  error?: string;
  invalid?: boolean;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode;
}

function Field({ label, error, invalid = false, children }: FieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': invalid || Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined })}
      {error && (
        <p id={`${id}-error`} data-tone="bad">
          {error}
        </p>
      )}
    </div>
  );
}
