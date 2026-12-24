/** Bản đồ khu vực bay. Màu của các hình nằm trong styles.css, mục "Bản đồ". */
import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import { useEffect, useEffectEvent, useRef } from 'react';

import { draftCenter, draftRing, zoneState, type Garden, type LatLng, type NoFlyZone, type ServiceArea, type ZoneDraft } from './model';

interface Props {
  zones: NoFlyZone[];
  gardens: Garden[];
  serviceAreas: ServiceArea[];
  /** Vườn vướng vùng đang xem hoặc đang vẽ. */
  hitGardenIds: string[];
  selected: NoFlyZone | undefined;
  draft: ZoneDraft | null;
  today: string;
  onSelect: (id: string) => void;
  onDraftChange: (draft: ZoneDraft) => void;
}

/** Đồng bằng sông Cửu Long. */
const HOME: L.LatLngBoundsLiteral = [[8.9, 104.7], [10.75, 106.5]];
const LIMIT: L.LatLngBoundsLiteral = [[6.5, 101], [24.5, 112]];

/** Tên do người dùng nhập, phải đưa vào dạng chữ thuần; Leaflet hiểu chuỗi là HTML. */
function label(text: string): HTMLElement {
  const el = document.createElement('span');
  el.textContent = text;
  return el;
}

const dot = (className: string, size: number) => L.divIcon({ className, iconSize: [size, size] });
const toPair = (p: L.LatLng): LatLng => [Number(p.lat.toFixed(5)), Number(p.lng.toFixed(5))];

export default function ZoneMap({ zones, gardens, serviceAreas, hitGardenIds, selected, draft, today, onSelect, onDraftChange }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map>(null);
  const select = useEffectEvent(onSelect);
  const change = useEffectEvent(onDraftChange);

  const clickMap = useEffectEvent((at: L.LatLng) => {
    if (!draft) return;
    const p = toPair(at);
    if (draft.shape === 'circle') onDraftChange({ ...draft, lat: String(p[0]), lng: String(p[1]) });
    else if (!draft.closed) onDraftChange({ ...draft, ring: [...draft.ring, p] });
  });

  useEffect(() => {
    const map = L.map(host.current!, { zoomControl: false, minZoom: 7, maxZoom: 18, maxBounds: LIMIT, doubleClickZoom: false });
    mapRef.current = map;
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Phóng to', zoomOutTitle: 'Thu nhỏ' }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);
    map.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      className: 'map-tiles',
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    }).addTo(map);
    // Khu vực đối tác luôn nằm dưới vùng cấm và vườn, dù bật sau.
    map.createPane('service').style.zIndex = '350';
    map.on('click', (e) => clickMap(e.latlng));

    const watcher = new ResizeObserver(() => map.invalidateSize());
    watcher.observe(host.current!);
    return () => {
      watcher.disconnect();
      map.remove();
    };
  }, []);

  useEffect(() => {
    const layer = L.layerGroup().addTo(mapRef.current!);
    for (const area of serviceAreas) {
      L.polygon(area.ring, { className: 'map-service', pane: 'service', interactive: false, smoothFactor: 0 }).addTo(layer);
      L.marker(L.latLngBounds(area.ring).getCenter(), {
        icon: L.divIcon({ className: 'map-service-name', html: label(area.partner), iconSize: [150, 20] }),
        interactive: false,
        keyboard: false,
      }).addTo(layer);
    }
    return () => {
      layer.remove();
    };
  }, [serviceAreas]);

  const drawing = draft !== null;
  const selectedId = selected?.id;
  useEffect(() => {
    const layer = L.layerGroup().addTo(mapRef.current!);
    for (const zone of zones) {
      // Đang sửa vùng nào thì chỉ hiện hình nháp của vùng đó.
      if (drawing && zone.id === selectedId) continue;
      const state = zoneState(zone, today);
      const shape = L.polygon(zone.ring, {
        className: `map-zone map-zone-${state}${zone.id === selectedId ? ' map-zone-selected' : ''}`,
        interactive: !drawing,
        smoothFactor: 0,
      }).addTo(layer);
      if (!drawing) {
        shape.bindTooltip(label(zone.name), { sticky: true });
        shape.on('click', () => select(zone.id));
      }
    }
    return () => {
      layer.remove();
    };
  }, [zones, selectedId, drawing, today]);

  const hitKey = hitGardenIds.join();
  useEffect(() => {
    const layer = L.layerGroup().addTo(mapRef.current!);
    const hits = new Set(hitKey.split(','));
    for (const garden of gardens) {
      const className = hits.has(garden.id) ? 'map-garden map-garden-hit' : 'map-garden';
      const name = label(`${garden.name}, ${garden.owner}`);
      L.polygon(garden.ring, { className, interactive: false }).addTo(layer);
      const point = L.circleMarker(L.latLngBounds(garden.ring).getCenter(), {
        className,
        radius: hits.has(garden.id) ? 6 : 4.5,
        interactive: !drawing,
      }).addTo(layer);
      if (!drawing) point.bindTooltip(name);
    }
    return () => {
      layer.remove();
    };
  }, [gardens, hitKey, drawing]);

  useEffect(() => {
    if (!draft) return;
    const layer = L.layerGroup().addTo(mapRef.current!);
    const ring = draftRing(draft);
    const open = draft.shape === 'polygon' && !draft.closed;
    const shape = open
      ? L.polyline(ring, { className: 'map-draft map-draft-open', interactive: false })
      : L.polygon(ring, { className: 'map-draft', interactive: false, smoothFactor: 0 });
    shape.addTo(layer);

    if (draft.shape === 'circle') {
      const center = draftCenter(draft);
      if (center) {
        const handle = L.marker(center, { icon: dot('map-point', 18), draggable: true, title: 'Tâm vùng', alt: 'Tâm vùng' }).addTo(layer);
        handle.on('drag', () => {
          const [lat, lng] = toPair(handle.getLatLng());
          shape.setLatLngs(draftRing({ ...draft, lat: String(lat), lng: String(lng) }));
        });
        handle.on('dragend', () => {
          const [lat, lng] = toPair(handle.getLatLng());
          change({ ...draft, lat: String(lat), lng: String(lng) });
        });
      }
      return () => {
        layer.remove();
      };
    }

    // Trong lúc kéo chỉ sửa hình trên bản đồ, thả tay mới ghi vào biểu mẫu.
    const addHandle = (at: LatLng, className: string, size: number, title: string, moved: (p: LatLng) => LatLng[]) => {
      const handle = L.marker(at, { icon: dot(className, size), draggable: true, title, alt: title, bubblingMouseEvents: false }).addTo(layer);
      handle.on('drag', () => shape.setLatLngs(moved(toPair(handle.getLatLng()))));
      handle.on('dragend', () => change({ ...draft, ring: moved(toPair(handle.getLatLng())) }));
      return handle;
    };

    ring.forEach((p, i) => {
      const closes = open && i === 0 && ring.length >= 3;
      const title = closes ? 'Khép ranh' : `Điểm ${i + 1}`;
      const handle = addHandle(p, closes ? 'map-point map-point-close' : 'map-point', closes ? 20 : 14, title, (q) =>
        ring.map((old, j) => (j === i ? q : old)),
      );
      if (closes) handle.on('click', () => change({ ...draft, closed: true }));
      if (!open && ring.length > 3) {
        handle.on('dblclick', () => change({ ...draft, ring: ring.filter((_, j) => j !== i) }));
      }
    });
    if (!open) {
      ring.forEach((p, i) => {
        const next = ring[(i + 1) % ring.length]!;
        addHandle([(p[0] + next[0]) / 2, (p[1] + next[1]) / 2], 'map-point map-point-mid', 10, 'Kéo để thêm điểm', (q) => [
          ...ring.slice(0, i + 1),
          q,
          ...ring.slice(i + 1),
        ]);
      });
    }
    return () => {
      layer.remove();
    };
  }, [draft]);

  // Mở vùng nào thì đưa bản đồ tới vùng đó, đóng lại thì về toàn cảnh. Lần đầu bản đồ hiện thẳng, không trượt.
  const showSelected = useEffectEvent(() => {
    mapRef.current!.fitBounds(selected ? L.latLngBounds(selected.ring) : HOME, {
      padding: selected ? [70, 70] : [0, 0],
      maxZoom: 13,
      animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      duration: 0.25,
    });
  });
  useEffect(() => showSelected(), [selectedId]);

  return (
    <div
      ref={host}
      className="map-canvas"
      data-drawing={drawing && !(draft.shape === 'polygon' && draft.closed)}
      role="region"
      aria-label="Bản đồ khu vực bay. Dùng phím mũi tên để di chuyển, phím cộng trừ để phóng to thu nhỏ."
    />
  );
}
