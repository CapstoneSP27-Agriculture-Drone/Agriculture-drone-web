/** Bản đồ chỉ xem: điểm xuất phát, bán kính nhận bay và vùng đối tác tự vẽ nếu có. */
import L from 'leaflet';
import { useEffect, useRef } from 'react';

import { createBaseMap } from '../zones/baseMap';
import { parseServiceArea } from './model';

interface Props {
  lat: number;
  lng: number;
  radiusKm: number;
  geojson: string | null;
}

export default function PartnerMap({ lat, lng, radiusKm, geojson }: Props) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Tắt phóng to bằng con lăn để không cản việc cuộn trang.
    const { map, destroy } = createBaseMap(host.current!, { compact: true, scrollWheelZoom: false });
    const bounds = L.latLng(lat, lng).toBounds(Math.max(radiusKm, 0.5) * 2000);
    map.fitBounds(bounds, { animate: false });
    L.circle([lat, lng], { radius: radiusKm * 1000, className: 'kyc-map-radius', interactive: false }).addTo(map);
    const area = parseServiceArea(geojson);
    if (area) {
      const shape = L.geoJSON(area, { style: { className: 'kyc-map-area' }, interactive: false }).addTo(map);
      map.fitBounds(bounds.extend(shape.getBounds()), { animate: false });
    }
    L.circleMarker([lat, lng], { radius: 6, className: 'kyc-map-base', interactive: false }).addTo(map);
    return destroy;
  }, [lat, lng, radiusKm, geojson]);

  // Mượn .zone-map để nút và màu trên bản đồ giống các trang khác.
  return (
    <div className="kyc-map zone-map">
      <div ref={host} className="map-canvas" role="region" aria-label="Bản đồ khu vực phục vụ" />
    </div>
  );
}
