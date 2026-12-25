/** Bản đồ nền dùng chung cho khu vực bay và vườn. Đổi nhà cung cấp nền bản đồ ở đây. */
import 'leaflet/dist/leaflet.css';

import L from 'leaflet';

const LIMIT: L.LatLngBoundsLiteral = [[6.5, 101], [24.5, 112]];

type Base = 'satellite' | 'street';
const BASES: { value: Base; label: string }[] = [
  { value: 'satellite', label: 'Vệ tinh' },
  { value: 'street', label: 'Đường phố' },
];

/** Nhớ nền đang chọn khi chuyển trang; tải lại trang thì về ảnh vệ tinh. */
let current: Base = 'satellite';

const ESRI_KEY = import.meta.env.VITE_ESRI_API_KEY;

const esriUrl = (service: string, key?: string) =>
  key
    ? `https://ibasemaps-api.arcgis.com/arcgis/rest/services/${service}/MapServer/tile/{z}/{y}/{x}?token=${encodeURIComponent(key)}`
    : `https://services.arcgisonline.com/ArcGIS/rest/services/${service}/MapServer/tile/{z}/{y}/{x}`;

function esriLayer(service: string, options: L.TileLayerOptions = {}): L.TileLayer {
  // Ở đồng bằng sông Cửu Long, nhiều nơi không có ảnh từ mức 19.
  const layer = L.tileLayer(esriUrl(service, ESRI_KEY), { maxNativeZoom: 18, maxZoom: 19, ...options });
  if (ESRI_KEY) {
    // Key sai hoặc hết hạn thì dùng địa chỉ không cần key, để bản đồ không bị trắng.
    layer.once('tileerror', () => {
      console.warn('Không tải được bản đồ Esri bằng VITE_ESRI_API_KEY, đang dùng địa chỉ không cần key. Kiểm tra lại key.');
      layer.setUrl(esriUrl(service));
    });
  }
  return layer;
}

function baseLayer(base: Base, places: boolean): L.Layer {
  if (base === 'street') {
    return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      className: 'map-tiles-street',
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    });
  }
  const imagery = esriLayer('World_Imagery', {
    attribution:
      'Powered by <a href="https://www.esri.com" target="_blank" rel="noreferrer">Esri</a> | Vantor, Earthstar Geographics, GIS User Community',
  });
  if (!places) return imagery;
  return L.layerGroup([
    imagery,
    // Tên địa danh, nằm trên ảnh. Làm mờ vì ranh tỉnh màu trắng dễ lẫn với ranh vùng cấm.
    esriLayer('Reference/World_Boundaries_and_Places', {
      zIndex: 2,
      opacity: 0.6,
      attribution: 'HERE, Garmin, © OpenStreetMap contributors',
    }),
  ]);
}

/** Hai nút chọn nền. */
function baseSwitch(position: L.ControlPosition, onPick: (base: Base) => void): L.Control {
  const control = new L.Control({ position });
  control.onAdd = () => {
    const box = L.DomUtil.create('div', 'map-base');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Nền bản đồ');
    const buttons = BASES.map(({ value, label: text }) => {
      const button = L.DomUtil.create('button', '', box);
      button.type = 'button';
      button.textContent = text;
      button.onclick = () => {
        onPick(value);
        mark();
      };
      return { value, button };
    });
    const mark = () => buttons.forEach(({ value, button }) => button.setAttribute('aria-pressed', String(value === current)));
    mark();
    // Bấm nút không được tính là bấm lên bản đồ, nếu không sẽ thêm điểm khi đang vẽ.
    L.DomEvent.disableClickPropagation(box);
    return box;
  };
  return control;
}

interface BaseMapOptions extends L.MapOptions {
  /** Bản đồ trong khung nhỏ: bỏ tên địa danh, đưa nút chọn nền lên góc trên. */
  compact?: boolean;
}

export function createBaseMap(host: HTMLElement, { compact = false, ...options }: BaseMapOptions = {}): { map: L.Map; destroy: () => void } {
  const map = L.map(host, { zoomControl: false, minZoom: 7, maxZoom: 18, maxBounds: LIMIT, doubleClickZoom: false, ...options });
  L.control.zoom({ position: 'bottomright', zoomInTitle: 'Phóng to', zoomOutTitle: 'Thu nhỏ' }).addTo(map);
  L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);
  map.attributionControl.setPrefix(false);

  let layer: L.Layer | undefined;
  const show = (base: Base) => {
    if (layer && base === current) return;
    layer?.remove();
    current = base;
    layer = baseLayer(base, !compact).addTo(map);
    // styles.css đổi màu hình vẽ theo nền.
    host.dataset.base = base;
  };
  show(current);
  baseSwitch(compact ? 'topright' : 'bottomright', show).addTo(map);

  const watcher = new ResizeObserver(() => map.invalidateSize());
  watcher.observe(host);
  return {
    map,
    destroy() {
      watcher.disconnect();
      map.remove();
    },
  };
}

/** Tên do người dùng nhập, phải đưa vào dạng chữ thuần; Leaflet hiểu chuỗi là HTML. */
export function label(text: string): HTMLElement {
  const el = document.createElement('span');
  el.textContent = text;
  return el;
}
