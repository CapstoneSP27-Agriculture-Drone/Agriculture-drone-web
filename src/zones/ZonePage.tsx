import { ArrowLeft, Ban, Clock3, History, Plus, Search } from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';

import { daysUntil, formatDate, formatNumber, todayInVietnam } from '../drones/model';
import { useGardens } from '../gardens/store';
import { isBeforeFlight } from '../orders/model';
import { useOrders } from '../orders/store';
import {
  areaKm2,
  draftFrom,
  draftRing,
  gardensInside,
  newDraft,
  ordersBlocked,
  queryZones,
  ZONE_STATE_LABEL,
  zoneFrom,
  zoneState,
  type NoFlyZone,
  type ZoneDraft,
  type ZoneFilter,
  type ZoneState,
} from './model';
import { deleteZone, saveZone, SERVICE_AREAS, useZones } from './store';
import { ZoneDetail } from './ZoneDetail';
import { ZoneForm } from './ZoneForm';

const ZoneMap = lazy(() => import('./ZoneMap'));

const FILTERS: { value: ZoneFilter; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'ACTIVE', label: ZONE_STATE_LABEL.ACTIVE },
  { value: 'UPCOMING', label: ZONE_STATE_LABEL.UPCOMING },
  { value: 'ENDED', label: ZONE_STATE_LABEL.ENDED },
];

const STATE_ICON = { ACTIVE: Ban, UPCOMING: Clock3, ENDED: History };
const NONE: never[] = [];

export function ZoneStateTag({ state }: { state: ZoneState }) {
  const Icon = STATE_ICON[state];
  return (
    <span className="state" data-state={state}>
      <Icon size={16} aria-hidden />
      {ZONE_STATE_LABEL[state]}
    </span>
  );
}

export function zonePeriod(zone: NoFlyZone): string {
  if (zone.validTo === null) return `Vĩnh viễn, từ ${formatDate(zone.validFrom)}`;
  return zone.validFrom === zone.validTo
    ? `Chỉ ngày ${formatDate(zone.validFrom)}`
    : `${formatDate(zone.validFrom)} đến ${formatDate(zone.validTo)}`;
}

/** /khu-vuc-bay, /khu-vuc-bay/them, /khu-vuc-bay/:id, /khu-vuc-bay/:id/sua dùng chung một bản đồ. */
export function ZonePage() {
  const zones = useZones();
  const allGardens = useGardens();
  const gardens = useMemo(() => allGardens.filter((g) => g.state !== 'REJECTED'), [allGardens]);
  const orders = useOrders().filter(isBeforeFlight);
  const navigate = useNavigate();
  // Câu báo kết quả đi theo lần chuyển trang, sang trang khác là tự hết.
  const done = (useLocation().state as { done?: string } | null)?.done ?? '';
  const { zoneId, mode } = useParams();
  const [params, setParams] = useSearchParams();
  const today = todayInVietnam();

  const filter = FILTERS.find((f) => f.value === params.get('loc'))?.value ?? 'ALL';
  const search = params.get('tim') ?? '';
  const rows = useMemo(() => queryZones(zones, filter, search, today), [zones, filter, search, today]);

  const adding = zoneId === 'them';
  const selected = adding ? undefined : zones.find((z) => z.id === zoneId);
  const editing = adding || (selected !== undefined && mode === 'sua');

  // Bản nháp gắn với đúng vùng đang mở; mở vùng khác thì bắt đầu lại từ dữ liệu đã lưu.
  const formKey = editing ? (selected?.id ?? 'them') : null;
  const [edited, setEdited] = useState<{ key: string; draft: ZoneDraft } | null>(null);
  const initial = useMemo(() => (selected ? draftFrom(selected) : newDraft(today)), [selected, today]);
  const draft = formKey === null ? null : edited?.key === formKey ? edited.draft : initial;

  const [layers, setLayers] = useState({ gardens: true, serviceAreas: false });

  const ring = draft ? draftRing(draft) : (selected?.ring ?? NONE);
  const hitGardens = gardensInside(ring, gardens);
  const shown = useMemo(() => (selected && !rows.includes(selected) ? [...rows, selected] : rows), [rows, selected]);

  const listUrl = { pathname: '/khu-vuc-bay', search: params.toString() };
  const zoneUrl = (id: string) => ({ pathname: `/khu-vuc-bay/${id}`, search: params.toString() });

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

  function closeForm() {
    setEdited(null);
    void navigate(selected ? zoneUrl(selected.id) : listUrl);
  }

  function save(finished: ZoneDraft) {
    const id = selected?.id ?? crypto.randomUUID();
    saveZone(zoneFrom(finished, id));
    setEdited(null);
    void navigate(zoneUrl(id), { state: { done: selected ? 'Đã lưu thay đổi.' : 'Đã thêm vùng cấm.' } });
  }

  return (
    <div className="zone-page">
      <title>Quản lý khu vực bay | AgriDrone</title>

      {draft && formKey ? (
        <ZoneForm
          key={formKey}
          draft={draft}
          isNew={adding}
          blockedOrders={ordersBlocked(
            { ring, validFrom: draft.validFrom, validTo: draft.permanent ? null : draft.validTo },
            orders,
            gardens,
            today,
          )}
          onChange={(next) => setEdited({ key: formKey, draft: next })}
          onCancel={closeForm}
          onSave={save}
        />
      ) : selected ? (
        <ZoneDetail
          key={selected.id}
          zone={selected}
          today={today}
          gardens={hitGardens}
          orders={ordersBlocked(selected, orders, gardens, today)}
          backTo={listUrl}
          editTo={{ ...zoneUrl(selected.id), pathname: `/khu-vuc-bay/${selected.id}/sua` }}
          done={done}
          onEnd={() => {
            saveZone({ ...selected, validTo: today });
            void navigate(zoneUrl(selected.id), { replace: true, state: { done: 'Vùng này hết cấm sau hôm nay.' } });
          }}
          onDelete={() => {
            deleteZone(selected.id);
            void navigate(listUrl, { replace: true, state: { done: `Đã xóa ${selected.name}.` } });
          }}
        />
      ) : zoneId ? (
        <section className="panel zone-panel">
          <p>Không tìm thấy vùng cấm này.</p>
          <Link to={listUrl} className="button button-quiet">
            Về danh sách
          </Link>
        </section>
      ) : (
        <section className="panel zone-panel" aria-labelledby="zones-title">
          <h1 id="zones-title">
            <i>Hôm nay đang có</i>
            <b>{zones.filter((z) => zoneState(z, today) === 'ACTIVE').length} vùng cấm bay</b>
          </h1>
          <Link to={{ ...listUrl, pathname: '/khu-vuc-bay/them' }} className="button button-main">
            <Plus size={18} aria-hidden />
            Thêm vùng cấm
          </Link>

          <div className="filters" role="group" aria-label="Lọc theo thời hạn">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                className="pill"
                aria-pressed={filter === f.value}
                onClick={() => setParam('loc', f.value, 'ALL')}
              >
                {f.label} <span>{queryZones(zones, f.value, '', today).length}</span>
              </button>
            ))}
          </div>
          <label className="search">
            <Search size={18} aria-hidden />
            <span className="sr-only">Tìm vùng cấm</span>
            <input type="search" placeholder="Tên vùng" value={search} onChange={(e) => setParam('tim', e.target.value, '')} />
          </label>

          <p className="done" role="status">
            {done}
          </p>
          {rows.length > 0 ? (
            <ul className="zone-list">
              {rows.map((z) => (
                <ZoneRow key={z.id} zone={z} today={today} blocked={ordersBlocked(z, orders, gardens, today).length} to={zoneUrl(z.id)} />
              ))}
            </ul>
          ) : (
            <div className="no-rows">
              <p>Không có vùng cấm nào khớp.</p>
              <button type="button" className="button button-quiet" onClick={() => setParams({}, { replace: true })}>
                Bỏ hết bộ lọc
              </button>
            </div>
          )}
        </section>
      )}

      <section className="panel zone-map" aria-label="Bản đồ">
        <Suspense fallback={<p className="map-loading">Đang tải bản đồ</p>}>
          <ZoneMap
            zones={shown}
            gardens={layers.gardens ? gardens : NONE}
            serviceAreas={layers.serviceAreas ? SERVICE_AREAS : NONE}
            hitGardenIds={hitGardens.map((g) => g.id)}
            selected={selected}
            draft={draft}
            today={today}
            onSelect={(id) => void navigate(zoneUrl(id))}
            onDraftChange={(next) => formKey && setEdited({ key: formKey, draft: next })}
          />
        </Suspense>
        <fieldset className="map-layers">
          <legend className="sr-only">Lớp hiển thị trên bản đồ</legend>
          <label>
            <input
              type="checkbox"
              checked={layers.gardens}
              onChange={(e) => setLayers({ ...layers, gardens: e.target.checked })}
            />
            <span className="key key-garden" aria-hidden />
            Vườn của khách
          </label>
          <label>
            <input
              type="checkbox"
              checked={layers.serviceAreas}
              onChange={(e) => setLayers({ ...layers, serviceAreas: e.target.checked })}
            />
            <span className="key key-service" aria-hidden />
            Khu vực phi công nhận bay
          </label>
        </fieldset>
        <p className="map-warning">Module này còn dùng dữ liệu mẫu, không dùng để bay thật.</p>
      </section>
    </div>
  );
}

interface ZoneRowProps {
  zone: NoFlyZone;
  today: string;
  blocked: number;
  to: { pathname: string; search: string };
}

function ZoneRow({ zone, today, blocked, to }: ZoneRowProps) {
  const state = zoneState(zone, today);
  const daysToStart = daysUntil(zone.validFrom, today);
  return (
    <li>
      <Link to={to}>
        <b>{zone.name}</b>
        <ZoneStateTag state={state} />
        <small>{zonePeriod(zone)}</small>
        <small>{formatNumber(areaKm2(zone.ring))} km²</small>
        {state === 'UPCOMING' && <small data-tone="warn">Còn {daysToStart} ngày nữa bắt đầu</small>}
        {blocked > 0 && <small data-tone="bad">{blocked} hợp đồng bị vướng</small>}
      </Link>
    </li>
  );
}

export function BackLink({ to, children }: { to: { pathname: string; search: string }; children: string }) {
  return (
    <Link to={to} className="zone-back">
      <ArrowLeft size={18} aria-hidden />
      {children}
    </Link>
  );
}
