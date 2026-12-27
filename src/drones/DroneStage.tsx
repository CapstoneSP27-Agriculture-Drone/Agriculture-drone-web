import { useCallback } from 'react';
import { DirectionalLight, Vector3, type Scene } from 'three';

import { buildAirframe, disposeModel } from './airframe';
import { DroneGlyph } from './DroneGlyph';
import type { AirframeLayout } from './model';
import { Turntable, type Staged } from './Turntable';

const VIEW = new Vector3(0, 0.47, 0.883);

/** Drone 3D ở trang chi tiết, theo loại khung và dung tích bình. */
export default function DroneStage({ layout, tankLitres, name }: { layout: AirframeLayout; tankLitres: number; name: string }) {
  const build = useCallback(
    (scene: Scene): Staged => {
      const key = new DirectionalLight('#f4ffe8', 2.4);
      key.position.set(-2, 4, 3);
      scene.add(key);
      const drone = buildAirframe(layout, tankLitres);
      scene.add(drone);
      const span = layout === 'hexa' ? 1.8 : 2.02;
      return {
        turning: drone,
        frame: (camera) => {
          // Lùi máy quay vừa đủ để cánh quạt không chạm mép khung ở mọi góc xoay.
          const distance = span / (Math.tan((camera.fov * Math.PI) / 360) * Math.min(camera.aspect, 1.45));
          camera.position.copy(VIEW).multiplyScalar(distance);
          camera.lookAt(0, -0.2, 0);
        },
        dispose: () => disposeModel(drone),
      };
    },
    [layout, tankLitres],
  );
  return (
    <Turntable build={build} startYaw={-0.42} label={`Mô hình minh họa ${name}`} fallback={<DroneGlyph layout={layout} />} />
  );
}
