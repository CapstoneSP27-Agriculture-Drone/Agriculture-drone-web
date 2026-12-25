/** Bản đồ một vườn: ranh, chỗ chụp từng ảnh và vùng cấm bay chạm vào vườn. Chỉ xem. */
import L from 'leaflet';
import { useEffect, useRef } from 'react';

import { createBaseMap, label } from '../zones/baseMap';
import { contains, zoneState, type NoFlyZone } from '../zones/model';
import type { Garden } from './model';

export default function GardenMap({ garden, zones, today }: { garden: Garden; zones: NoFlyZone[]; today: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Bản đồ nằm trong khung cuộn: lăn chuột phải cuộn khung, không phóng to bản đồ.
    const { map, destroy } = createBaseMap(host.current!, { compact: true, scrollWheelZoom: false });
    for (const zone of zones) {
      L.polygon(zone.ring, { className: `map-zone map-zone-${zoneState(zone, today)}`, interactive: false, smoothFactor: 0 }).addTo(map);
    }
    L.polygon(garden.ring, { className: 'map-plot', interactive: false, smoothFactor: 0 }).addTo(map);
    garden.photos.forEach((photo, i) => {
      const inside = contains(garden.ring, photo.at);
      const name = `Ảnh ${i + 1}, ${inside ? 'trong ranh' : 'ngoài ranh'}`;
      L.marker(photo.at, {
        icon: L.divIcon({ className: `map-photo${inside ? '' : ' map-photo-out'}`, html: label(String(i + 1)), iconSize: [24, 24] }),
        alt: name,
        keyboard: false,
      })
        .bindTooltip(label(name))
        .addTo(map);
    });
    const points = [...garden.ring, ...garden.photos.map((p) => p.at)];
    // Chừa chỗ cho nút chọn nền ở trên, nút phóng to bên phải và dòng ghi nguồn ở dưới.
    map.fitBounds(L.latLngBounds(points), { paddingTopLeft: [22, 70], paddingBottomRight: [70, 48], maxZoom: 17, animate: false });
    return destroy;
  }, [garden, zones, today]);

  return <div ref={host} className="map-canvas" role="region" aria-label={`Bản đồ ranh ${garden.name}`} />;
}
