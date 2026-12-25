/** Bản đồ nền dùng chung cho khu vực bay và vườn. Đổi nhà cung cấp nền bản đồ ở đây. */
import 'leaflet/dist/leaflet.css';

import L from 'leaflet';

const LIMIT: L.LatLngBoundsLiteral = [[6.5, 101], [24.5, 112]];

export function createBaseMap(host: HTMLElement, options: L.MapOptions = {}): { map: L.Map; destroy: () => void } {
  const map = L.map(host, { zoomControl: false, minZoom: 7, maxZoom: 18, maxBounds: LIMIT, doubleClickZoom: false, ...options });
  L.control.zoom({ position: 'bottomright', zoomInTitle: 'Phóng to', zoomOutTitle: 'Thu nhỏ' }).addTo(map);
  L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);
  map.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    className: 'map-tiles',
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
  }).addTo(map);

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
