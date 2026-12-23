import { useEffect, useRef, useState } from 'react';
import {
  ACESFilmicToneMapping,
  DirectionalLight,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { buildAirframe, disposeAirframe } from './airframe';
import { DroneGlyph } from './DroneGlyph';
import type { AirframeLayout } from './model';

const START_YAW = -0.42;
const VIEW = new Vector3(0, 0.47, 0.883);
const KEY_STEP = Math.PI / 12;

/** Drone 3D xoay bằng cách kéo hoặc phím mũi tên. Chỉ vẽ lại khi có thay đổi, không chạy vòng lặp nền. */
export default function DroneStage({ layout, tankLitres, name }: { layout: AirframeLayout; tankLitres: number; name: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const turnRef = useRef<(yaw: number) => void>(() => {});
  const yawRef = useRef(START_YAW);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      // Máy không bật WebGL: hiện hình vẽ phẳng thay cho mô hình.
      queueMicrotask(() => setFailed(true));
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    host.appendChild(renderer.domElement);

    const scene = new Scene();
    const pmrem = new PMREMGenerator(renderer);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = environment.texture;
    const key = new DirectionalLight('#f4ffe8', 2.4);
    key.position.set(-2, 4, 3);
    scene.add(key);

    const camera = new PerspectiveCamera(27, 1, 0.1, 30);

    const drone = buildAirframe(layout, tankLitres);
    const span = layout === 'hexa' ? 1.8 : 2.02;
    drone.rotation.y = yawRef.current;
    scene.add(drone);

    const draw = () => renderer.render(scene, camera);
    turnRef.current = (yaw) => {
      yawRef.current = yaw;
      drone.rotation.y = yaw;
      draw();
    };

    const observer = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      // Lùi máy quay vừa đủ để cánh quạt không chạm mép khung ở mọi góc xoay.
      const distance = span / (Math.tan((camera.fov * Math.PI) / 360) * Math.min(camera.aspect, 1.45));
      camera.position.copy(VIEW).multiplyScalar(distance);
      camera.lookAt(0, -0.2, 0);
      camera.updateProjectionMatrix();
      draw();
    });
    observer.observe(host);

    return () => {
      observer.disconnect();
      turnRef.current = () => {};
      disposeAirframe(drone);
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [layout, tankLitres]);

  if (failed) {
    return (
      <div className="stage-flat">
        <DroneGlyph layout={layout} />
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      className="stage-canvas"
      role="img"
      tabIndex={0}
      aria-label={`Mô hình minh họa ${name}. Kéo ngang hoặc bấm phím mũi tên trái, phải để xoay.`}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) turnRef.current(yawRef.current + e.movementX * 0.011);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        turnRef.current(yawRef.current + (e.key === 'ArrowRight' ? KEY_STEP : -KEY_STEP));
      }}
    />
  );
}
