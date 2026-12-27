import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ACESFilmicToneMapping,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const KEY_STEP = Math.PI / 12;

export interface Staged {
  /** Phần xoay theo tay người dùng. */
  turning: Object3D;
  /** Đặt máy quay theo tỉ lệ khung. */
  frame: (camera: PerspectiveCamera) => void;
  /** Đoạn chuyển động mở đầu: nhận số giây đã chạy, trả về false khi xong. */
  play?: (seconds: number) => boolean;
  dispose: () => void;
}

interface Props {
  /** Phải giữ nguyên giữa các lần render (hàm ngoài component hoặc useCallback), đổi hàm là dựng lại cảnh. */
  build: (scene: Scene, renderer: WebGLRenderer) => Staged;
  startYaw: number;
  label: string;
  /** Hiện khi máy không bật WebGL. */
  fallback: ReactNode;
}

/** Mô hình 3D xoay bằng cách kéo hoặc phím mũi tên. Chỉ vẽ lại khi có thay đổi, không chạy vòng lặp nền. */
export function Turntable({ build, startYaw, label, fallback }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const turnRef = useRef<(yaw: number) => void>(() => {});
  const yawRef = useRef(startYaw);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true });
    } catch {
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

    const camera = new PerspectiveCamera(27, 1, 0.1, 60);
    const staged = build(scene, renderer);
    staged.turning.rotation.y = yawRef.current;

    const draw = () => renderer.render(scene, camera);
    turnRef.current = (yaw) => {
      yawRef.current = yaw;
      staged.turning.rotation.y = yaw;
      draw();
    };

    const observer = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      staged.frame(camera);
      camera.updateProjectionMatrix();
      draw();
    });
    observer.observe(host);

    let request = 0;
    if (staged.play) {
      let start: number | undefined;
      const tick = (time: number) => {
        start ??= time;
        const more = staged.play!((time - start) / 1000);
        draw();
        if (more) request = requestAnimationFrame(tick);
      };
      staged.play(0);
      request = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      turnRef.current = () => {};
      staged.dispose();
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [build]);

  if (failed) return <div className="stage-flat">{fallback}</div>;

  return (
    <div
      ref={hostRef}
      className="stage-canvas"
      role="img"
      tabIndex={0}
      aria-label={`${label}. Kéo ngang hoặc bấm phím mũi tên trái, phải để xoay.`}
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
