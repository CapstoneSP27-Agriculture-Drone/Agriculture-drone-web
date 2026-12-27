import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PCFShadowMap,
  PlaneGeometry,
  RingGeometry,
  ShadowMaterial,
  Vector3,
  type Material,
  type Scene,
  type WebGLRenderer,
} from 'three';

import { buildAirframe, disposeModel, PROP } from '../drones/airframe';
import { DroneGlyph } from '../drones/DroneGlyph';
import { Turntable, type Staged } from '../drones/Turntable';

const FIELD_RADIUS = 2.25;
const PAD_RADIUS = 0.92;
/** Từ gốc mô hình drone xuống đáy càng đáp. */
const SKID = 0.52;
const PAD_TOP = 0.07;
const VIEW = new Vector3(0, 0.5, 0.866);
const LOOK_Y = 0.16;

const FLIGHT_HEIGHT = 1;
const DESCENT_S = 2.4;
const SPIN_DOWN_S = 1.5;

/** Mỗi lần mở web chỉ hạ cánh một lần; quay lại trang chủ thì drone đã đậu sẵn. */
let landed = false;

/** Một khóm lúa: vài lá mảnh tỏa ra từ gốc. */
function riceClump(): BufferGeometry {
  const points: number[] = [];
  const blades = 9;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2;
    const lean = i % 2 ? 0.055 : 0.1;
    const height = i % 2 ? 0.25 : 0.19;
    const [x, z] = [Math.cos(a), Math.sin(a)];
    const w = 0.016;
    const mid = [x * lean * 0.35, height * 0.6, z * lean * 0.35] as const;
    points.push(-z * w, 0, x * w, z * w, 0, -x * w, ...mid);
    points.push(mid[0] - z * w, mid[1], mid[2] + x * w, mid[0] + z * w, mid[1], mid[2] - x * w, x * lean, height, z * lean);
    points.push(-z * w, 0, x * w, mid[0] + z * w, mid[1], mid[2] - x * w, mid[0] - z * w, mid[1], mid[2] + x * w);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  // Pháp tuyến hướng lên để cả ruộng ăn sáng đều, không lốm đốm theo từng lá.
  geometry.setAttribute('normal', new Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return geometry;
}

/** Số giả ngẫu nhiên cố định theo vị trí: ruộng nhìn tự nhiên mà lần nào mở cũng giống nhau. */
const noise = (n: number) => MathUtils.euclideanModulo(Math.sin(n * 127.1) * 43758.5453, 1);

function buildField(): Group {
  const field = new Group();
  const add = (geometry: BufferGeometry, material: Material, y: number) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.y = y;
    mesh.receiveShadow = true;
    field.add(mesh);
    return mesh;
  };
  const flat = <T extends BufferGeometry>(geometry: T) => geometry.rotateX(-Math.PI / 2);

  const bank = new MeshStandardMaterial({ color: '#e4e5dd', roughness: 0.9 });
  const water = new MeshStandardMaterial({ color: '#cfd8d3', roughness: 0.22, metalness: 0.1 });
  const ink = new MeshStandardMaterial({ color: '#1c2121', roughness: 0.7 });
  // Đậm hơn --lime một chút để sau khi qua bước chỉnh tông vẫn ra màu xanh chanh.
  const lime = new MeshStandardMaterial({ color: '#a6ee5f', roughness: 0.6 });
  const white = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 });

  add(new CylinderGeometry(FIELD_RADIUS, FIELD_RADIUS - 0.05, 0.16, 128), bank, -0.08);
  add(flat(new RingGeometry(PAD_RADIUS, FIELD_RADIUS - 0.1, 128)), water, 0.004);
  // Bờ ruộng dẫn ra bãi đáp.
  const pathEnd = FIELD_RADIUS - 0.07;
  add(new BoxGeometry(0.34, 0.05, pathEnd - PAD_RADIUS), bank, 0.02).position.z = (pathEnd + PAD_RADIUS) / 2;

  add(new CylinderGeometry(PAD_RADIUS, PAD_RADIUS + 0.04, PAD_TOP, 96), ink, PAD_TOP / 2);
  add(flat(new RingGeometry(PAD_RADIUS - 0.13, PAD_RADIUS - 0.07, 96)), lime, PAD_TOP + 0.002);
  for (const x of [-0.2, 0.2]) add(flat(new PlaneGeometry(0.09, 0.62)), white, PAD_TOP + 0.002).position.x = x;
  add(flat(new PlaneGeometry(0.4, 0.09)), white, PAD_TOP + 0.002);

  const spots: [number, number][] = [];
  const row = 0.15;
  for (let i = -15; i <= 15; i++) {
    for (let j = -22; j <= 22; j++) {
      const seed = i * 53 + j * 7;
      const x = i * row + (noise(seed) - 0.5) * 0.03;
      const z = j * 0.1 + (noise(seed + 0.5) - 0.5) * 0.04;
      const r = Math.hypot(x, z);
      if (r < PAD_RADIUS + 0.14 || r > FIELD_RADIUS - 0.2 || (z > 0 && Math.abs(x) < 0.26)) continue;
      spots.push([x, z]);
    }
  }
  const rice = new InstancedMesh(riceClump(), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, side: 2 }), spots.length);
  const at = new Object3D();
  const tint = new Color();
  const [young, ripe] = [new Color('#7fa565'), new Color('#bccf8c')];
  spots.forEach(([x, z], i) => {
    at.position.set(x, 0, z);
    at.rotation.y = noise(i) * Math.PI;
    at.scale.setScalar(0.82 + noise(i + 0.3) * 0.36);
    at.updateMatrix();
    rice.setMatrixAt(i, at.matrix);
    rice.setColorAt(i, tint.lerpColors(young, ripe, noise(i + 0.7)));
  });
  rice.castShadow = true;
  rice.receiveShadow = true;
  field.add(rice);
  return field;
}

function buildHome(scene: Scene, renderer: WebGLRenderer): Staged {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  scene.environmentIntensity = 0.75;

  // Nắng chính từ bên trái phía trước: tạo khối cho thân máy và bóng cánh quạt trên ruộng.
  const sun = new DirectionalLight('#fff6e6', 2.6);
  sun.position.set(-3.2, 6, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.015;
  sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 13 });
  scene.add(sun);

  const model = new Group();
  model.add(buildField());
  const drone = buildAirframe('quad-coaxial', 40);
  drone.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
  });
  model.add(drone);

  const props = drone.getObjectsByProperty('name', PROP);
  const restAngles = props.map((p) => p.rotation.y);
  const blur = new MeshBasicMaterial({ color: '#59635f', transparent: true, opacity: 0, depthWrite: false, side: 2 });
  const discs = props.map((p) => {
    const disc = new Mesh(new CircleGeometry(0.66, 48).rotateX(-Math.PI / 2), blur);
    p.add(disc);
    return disc;
  });

  const ground = new Mesh(new PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.13 }));
  ground.position.y = -0.17;
  ground.receiveShadow = true;
  scene.add(model, ground);

  const total = DESCENT_S + SPIN_DOWN_S;
  const pose = (t: number) => {
    const fall = Math.min(t / DESCENT_S, 1);
    drone.position.y = PAD_TOP + SKID + FLIGHT_HEIGHT * (1 - fall) ** 3;
    drone.rotation.z = Math.sin(t * 2.6) * 0.035 * (1 - fall);
    // Cánh quay đều khi hạ, chậm dần sau khi chạm bãi và dừng đúng góc nghỉ.
    const left = 1 - Math.max(0, t - DESCENT_S) / SPIN_DOWN_S;
    const turns = 30 * (Math.max(0, DESCENT_S - t) + (SPIN_DOWN_S * left ** 2) / 2);
    props.forEach((p, i) => (p.rotation.y = restAngles[i]! + (i % 2 ? turns : -turns)));
    blur.opacity = 0.16 * left;
    discs.forEach((d) => (d.visible = left > 0));
  };

  const still = landed || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  pose(still ? total : 0);

  return {
    turning: model,
    frame: (camera) => {
      const half = Math.tan((camera.fov * Math.PI) / 360);
      // Vừa bề ngang của ruộng, và từ mép ruộng gần nhất đến drone lúc còn trên cao.
      const distance = Math.max((FIELD_RADIUS + 0.12) / (half * camera.aspect) + 0.9, 1.42 / half + 1.79);
      camera.position.copy(VIEW).multiplyScalar(distance);
      camera.position.y += LOOK_Y;
      camera.lookAt(0, LOOK_Y, 0);
    },
    play: still
      ? undefined
      : (seconds) => {
          pose(Math.min(seconds, total));
          landed = seconds >= total;
          return !landed;
        },
    dispose: () => {
      disposeModel(model);
      ground.geometry.dispose();
      ground.material.dispose();
      sun.dispose();
    },
  };
}

/** Cảnh minh họa ở trang chủ: drone đậu trên bãi đáp giữa ruộng lúa. Không gắn với drone nào trong hệ thống. */
export default function HomeStage() {
  return (
    <Turntable
      build={buildHome}
      startYaw={-0.5}
      label="Mô hình minh họa drone phun thuốc đậu giữa ruộng lúa"
      fallback={<DroneGlyph layout="quad-coaxial" />}
    />
  );
}
