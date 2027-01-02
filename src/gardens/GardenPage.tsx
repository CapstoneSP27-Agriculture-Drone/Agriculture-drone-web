import { CircleCheck, CircleX, Clock3 } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';

import { errorText } from '../api/client';
import { LIVE } from '../api/config';
import { FilterPills, NoRows, SearchBox, SelectBox, useListParams } from '../app/list';
import { LoadState, Tag } from '../app/parts';
import { CROP_LABEL, formatDate, formatNumber, todayInVietnam } from '../drones/model';
import { useOrders } from '../orders/store';
import { useSettings } from '../settings/store';
import { useZones } from '../zones/store';
import { GardenDetail } from './GardenDetail';
import { areaGapText, GARDEN_STATE_LABEL, isAreaOff, matchesGarden, queryGardens, type CropFilter, type GardenFilter, type GardenState } from './model';
import { reloadGardens, useGardenLoad, useGardens } from './store';

const FILTERS: { value: GardenFilter; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'PENDING_REVIEW', label: GARDEN_STATE_LABEL.PENDING_REVIEW },
  { value: 'APPROVED', label: GARDEN_STATE_LABEL.APPROVED },
  { value: 'REJECTED', label: GARDEN_STATE_LABEL.REJECTED },
  { value: 'AREA_OFF', label: 'Lệch diện tích' },
];

const CROPS: { value: CropFilter; label: string }[] = [
  { value: 'ALL', label: 'Mọi loại' },
  { value: 'RICE', label: CROP_LABEL.RICE },
  { value: 'DURIAN', label: CROP_LABEL.DURIAN },
  { value: 'MANGO', label: CROP_LABEL.MANGO },
  { value: 'OTHER', label: 'Cây khác' },
];

const STATE_TAG = {
  PENDING_REVIEW: { icon: Clock3, tone: 'warn' },
  APPROVED: { icon: CircleCheck, tone: 'ok' },
  REJECTED: { icon: CircleX, tone: 'bad' },
} as const;

export function GardenTag({ state }: { state: GardenState }) {
  return (
    <Tag icon={STATE_TAG[state].icon} tone={STATE_TAG[state].tone}>
      {GARDEN_STATE_LABEL[state]}
    </Tag>
  );
}

export function GardenPage() {
  const gardens = useGardens();
  const { loaded, loading, error } = useGardenLoad();
  const zones = useZones();
  const orders = useOrders();
  const { params: rules } = useSettings();
  const { gardenId } = useParams();
  const list = useListParams();
  const today = todayInVietnam();

  const filter = list.pick('loc', FILTERS, 'ALL');
  const crop = list.pick('cay', CROPS, 'ALL');
  const rows = queryGardens(gardens, { filter, crop, text: list.text }, rules);

  // Màn hình rộng luôn có sẵn một vườn ở khung chi tiết; duyệt xong khung này không nhảy sang vườn khác.
  const [firstId, setFirstId] = useState(rows[0]?.id);
  // Lần đầu mở trang danh sách còn đang tải, có rồi mới chọn.
  if (firstId === undefined && rows[0]) setFirstId(rows[0].id);
  const selected = gardens.find((g) => g.id === (gardenId ?? firstId));

  return (
    <div className="drone-page" data-chosen={gardenId !== undefined}>
      <title>Quản lý vườn | AgriDrone</title>
      <section className="panel fleet" aria-labelledby="gardens-title">
        <h1 id="gardens-title">
          <i>Khách đã gửi</i>
          <b>{loaded ? `${gardens.length} vườn` : 'Vườn'}</b>
        </h1>
        <FilterPills
          label="Lọc theo tình trạng duyệt"
          options={FILTERS.map((f) => ({ ...f, count: gardens.filter((g) => matchesGarden(g, f.value, rules)).length }))}
          value={filter}
          onPick={(value) => list.set('loc', value, 'ALL')}
        />
        <div className="tools">
          <SearchBox label="Tìm vườn" hint="Tên vườn, khách, điện thoại hoặc nơi" value={list.text} onChange={(v) => list.set('tim', v)} />
          <SelectBox label="Cây" options={CROPS} value={crop} onPick={(value) => list.set('cay', value, 'ALL')} />
          {LIVE && (
            <button type="button" className="button button-quiet" disabled={loading} onClick={reloadGardens}>
              {loading ? 'Đang tải' : 'Tải lại'}
            </button>
          )}
        </div>
        {loaded && error !== null && (
          <p className="note" data-tone="warn" role="alert">
            Chưa tải được danh sách mới, đang hiện dữ liệu cũ. {errorText(error)}
          </p>
        )}

        <p className="sr-only" role="status">
          {loaded && `Đang hiện ${rows.length} vườn`}
        </p>
        {!loaded ? (
          <LoadState what="danh sách vườn" error={error} retry={reloadGardens} />
        ) : rows.length === 0 ? (
          <NoRows onClear={list.clear}>Không có vườn nào khớp với bộ lọc này.</NoRows>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Vườn</th>
                <th scope="col">Khách</th>
                <th scope="col">Cây và diện tích</th>
                <th scope="col">Trạng thái</th>
                <th scope="col" className="cell-minor">
                  Gửi duyệt
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((g) => (
                <tr key={g.id} data-selected={g === selected}>
                  <th scope="row">
                    <Link
                      to={{ pathname: `/nguoi-dung/vuon/${g.id}`, search: list.search }}
                      className="row-link"
                      aria-current={g === selected ? 'true' : undefined}
                    >
                      {g.name}
                    </Link>
                    <small>{g.address}</small>
                  </th>
                  <td>
                    {g.owner}
                    <small>{g.ownerPhone}</small>
                  </td>
                  <td>
                    {g.cropName}, {formatNumber(g.areaHa)} ha
                    {isAreaOff(g, rules) && <small data-tone="warn">{areaGapText(g)}</small>}
                  </td>
                  <td>
                    <GardenTag state={g.state} />
                  </td>
                  <td className="cell-minor">{formatDate(g.submittedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {selected ? (
        <GardenDetail
          key={selected.id}
          garden={selected}
          zones={zones}
          orders={orders.filter((o) => o.gardenId === selected.id)}
          today={today}
          backTo={{ pathname: '/nguoi-dung/vuon', search: list.search }}
        />
      ) : !loaded || (gardenId ?? firstId) === undefined ? (
        <section className="panel detail detail-missing">
          <p>{loaded ? 'Chưa có vườn nào để xem.' : 'Chi tiết vườn hiện ở đây khi tải xong danh sách.'}</p>
        </section>
      ) : (
        <section className="panel detail detail-missing">
          <p>Không tìm thấy vườn này. Có thể khách đã rút về để sửa.</p>
          <Link to="/nguoi-dung/vuon" className="button button-quiet">
            Về danh sách vườn
          </Link>
        </section>
      )}
    </div>
  );
}
