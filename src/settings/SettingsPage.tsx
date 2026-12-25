import { ArrowRight, Plus } from 'lucide-react';
import { useRef, useState, type SubmitEvent } from 'react';

import { LIVE } from '../api/config';
import { Field } from '../app/Field';
import { SampleNote } from '../app/list';
import {
  changesIn,
  draftProblems,
  newCrop,
  PARAM_GROUPS,
  settingsFrom,
  type CropDraft,
  type SettingsDraft,
} from './model';
import { QuotePreview } from './QuotePreview';
import { editSettings, emptyDraft, saveSettings, useSettings, useSettingsDraft } from './store';

export function SettingsPage() {
  const settings = useSettings();
  const edited = useSettingsDraft();
  const draft = edited ?? emptyDraft();
  const [submitted, setSubmitted] = useState(false);
  const [done, setDone] = useState('');
  const form = useRef<HTMLFormElement>(null);

  const found = draftProblems(draft);
  const problems = submitted ? found : {};
  const changes = changesIn(draft, settings);
  const valid = Object.keys(found).length === 0;

  function edit(next: SettingsDraft) {
    setDone('');
    editSettings(next);
  }
  const editCrop = (cropType: string, change: Partial<CropDraft>) =>
    edit({ ...draft, crops: draft.crops.map((c) => (c.cropType === cropType ? { ...c, ...change } : c)) });

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid) {
      setSubmitted(true);
      // Ô sai đầu tiên theo thứ tự trên màn hình.
      const first = [...form.current!.querySelectorAll<HTMLInputElement>('[data-key]')].find((el) => found[el.dataset.key!]);
      first?.focus();
      return;
    }
    await saveSettings(draft);
    setSubmitted(false);
    setDone(`Đã lưu ${changes.length} thay đổi.`);
  }

  return (
    <div className="settings-page">
      <title>Giá và quy định | AgriDrone</title>
      <form ref={form} className="panel fleet" aria-labelledby="settings-title" onSubmit={(e) => void submit(e)} noValidate>
        <h1 id="settings-title">
          <i>Đang áp dụng</i>
          <b>Giá và quy định</b>
        </h1>
        <SampleNote live={LIVE} />
        <p className="settings-intro">Thay đổi chỉ áp dụng cho báo giá tính sau khi lưu. Hợp đồng đã báo giá giữ nguyên giá cũ.</p>

        <section className="settings-group" aria-labelledby="crops-title">
          <h2 id="crops-title">Giá theo cây</h2>
          <ul className="crop-rows">
            {draft.crops.map((c) => (
              <CropRow
                key={c.cropType}
                crop={c}
                problems={problems}
                onChange={(change) => editCrop(c.cropType, change)}
                onRemove={() => edit({ ...draft, crops: draft.crops.filter((o) => o !== c) })}
              />
            ))}
          </ul>
          <button
            type="button"
            className="button button-quiet button-icon"
            onClick={() => edit({ ...draft, crops: [...draft.crops, newCrop(crypto.randomUUID())] })}
          >
            <Plus size={18} aria-hidden />
            Thêm cây
          </button>
          <p className="settings-help">
            Giá là tiền công phun, không gồm thuốc vì khách luôn tự chuẩn bị. Cây ngừng nhận thì khách không chọn được khi khai vườn mới. Dung sai bay chưa vào công thức tính tiền vì nhóm chưa chốt cách áp dụng.
          </p>
        </section>

        {PARAM_GROUPS.map((group) => (
          <section key={group.title} className="settings-group" aria-label={group.title}>
            <h2>{group.title}</h2>
            <div className="settings-fields">
              {group.fields.map((f) => (
                <Field key={f.key} label={f.label} help={f.unit} error={problems[f.key]}>
                  {(props) => (
                    <input
                      {...props}
                      data-key={f.key}
                      type="text"
                      inputMode={f.kind === 'whole' || f.kind === 'money' ? 'numeric' : 'decimal'}
                      value={draft.params[f.key]}
                      onChange={(e) => edit({ ...draft, params: { ...draft.params, [f.key]: e.target.value } })}
                    />
                  )}
                </Field>
              ))}
            </div>
          </section>
        ))}

        <div className="save-bar">
          <p role="status">{done || (changes.length > 0 ? `${changes.length} thay đổi chưa lưu` : 'Chưa có thay đổi nào')}</p>
          <button
            type="button"
            className="button button-quiet"
            disabled={edited === null || changes.length === 0}
            onClick={() => {
              editSettings(null);
              setSubmitted(false);
            }}
          >
            Bỏ thay đổi
          </button>
          <button type="submit" className="button button-main" disabled={changes.length === 0}>
            Lưu
          </button>
        </div>
      </form>

      <aside className="panel detail detail-plain" aria-label="Xem trước">
        <QuotePreview settings={valid ? settingsFrom(draft, settings) : settings} stale={!valid} />
        <section className="facts">
          <h3>Thay đổi chưa lưu</h3>
          {changes.length === 0 ? (
            <p className="quiet">Chưa có. Sửa ô nào thì giá trị cũ và mới hiện ở đây để so.</p>
          ) : (
            <ul className="changes">
              {changes.map((c) => (
                <li key={c.key}>
                  <small>{c.label}</small>
                  {c.from && (
                    <>
                      <span>{c.from}</span>
                      <ArrowRight size={16} aria-label="thành" />
                    </>
                  )}
                  <b>{c.to}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}

interface CropRowProps {
  crop: CropDraft;
  problems: Record<string, string>;
  onChange: (change: Partial<CropDraft>) => void;
  onRemove: () => void;
}

function CropRow({ crop, problems, onChange, onRemove }: CropRowProps) {
  const key = (name: keyof CropDraft) => `${crop.cropType}.${name}`;
  const input = (name: 'name' | 'pricePerHa' | 'sprayVolumeLPerHa' | 'flightKmAllowance', label: string, help: string | undefined, numeric = true) => (
    <Field label={label} help={help} error={problems[key(name)]}>
      {(props) => (
        <input
          {...props}
          data-key={key(name)}
          type="text"
          inputMode={numeric ? 'decimal' : undefined}
          maxLength={60}
          autoFocus={name === 'name'}
          value={crop[name]}
          onChange={(e) => onChange({ [name]: e.target.value })}
        />
      )}
    </Field>
  );
  return (
    <li data-off={!crop.enabled}>
      <div className="crop-row-head">
        {crop.isNew ? input('name', 'Tên cây', undefined, false) : <h3>{crop.name}</h3>}
        {crop.isNew ? (
          <button type="button" className="button button-quiet" onClick={onRemove}>
            Bỏ cây này
          </button>
        ) : (
          <label className="check">
            <input type="checkbox" checked={crop.enabled} onChange={(e) => onChange({ enabled: e.target.checked })} />
            Đang nhận
          </label>
        )}
      </div>
      <div className="settings-fields">
        {input('pricePerHa', 'Giá công phun', 'đồng mỗi ha')}
        {input('sprayVolumeLPerHa', 'Lượng nước', 'lít mỗi ha, có thể để trống')}
        {input('flightKmAllowance', 'Dung sai bay', '% quãng đường')}
      </div>
    </li>
  );
}
