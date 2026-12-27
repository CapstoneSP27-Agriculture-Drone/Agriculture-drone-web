/** Dựng mô hình 3D của drone phun thuốc bằng hình khối cơ bản, theo loại khung và dung tích bình. */
import {
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import type { AirframeLayout } from './model';

/** Tên của từng bộ cánh quạt trong mô hình, để cảnh khác tìm ra và cho quay. */
export const PROP = 'prop';

const ARM_ANGLES: Record<AirframeLayout, number[]> = {
  'quad-coaxial': [48, 132, 228, 312],
  quad: [48, 132, 228, 312],
  hexa: [32, 90, 148, 212, 270, 328],
};

function bladeShape(length: number): Shape {
  const s = new Shape();
  s.moveTo(0, -0.02);
  s.bezierCurveTo(length * 0.15, -0.075, length * 0.4, -0.07, length, -0.018);
  s.quadraticCurveTo(length * 1.015, 0, length, 0.012);
  s.bezierCurveTo(length * 0.6, 0.03, length * 0.25, 0.035, 0, 0.02);
  return s;
}

export function buildAirframe(layout: AirframeLayout, tankLitres: number): Group {
  const shell = new MeshStandardMaterial({ color: '#6f7875', metalness: 0.5, roughness: 0.38 });
  const carbon = new MeshStandardMaterial({ color: '#343a39', metalness: 0.45, roughness: 0.4 });
  const dark = new MeshStandardMaterial({ color: '#1f2423', metalness: 0.4, roughness: 0.5 });
  const metal = new MeshStandardMaterial({ color: '#c4cac6', metalness: 0.85, roughness: 0.28 });
  const tank = new MeshStandardMaterial({ color: '#c3cdb9', metalness: 0, roughness: 0.35, transparent: true, opacity: 0.88 });
  const lime = new MeshStandardMaterial({ color: '#caf99c', metalness: 0, roughness: 0.5 });

  const drone = new Group();
  const add = (geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0, parent: Group = drone) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const rod = (from: Vector3, to: Vector3, r1: number, r2: number, material: Material) => {
    const dir = to.clone().sub(from);
    const mesh = add(new CylinderGeometry(r2, r1, dir.length(), 20), material);
    mesh.position.copy(from).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize());
  };

  // Thân: khung giữa, vỏ mũi, pin, bình thuốc to theo dung tích.
  add(new RoundedBoxGeometry(0.44, 0.16, 0.95, 5, 0.06), carbon, 0, 0, 0);
  add(new RoundedBoxGeometry(0.4, 0.2, 0.42, 6, 0.09), shell, 0, 0.1, 0.36);
  add(new RoundedBoxGeometry(0.2, 0.06, 0.03, 3, 0.012), dark, 0, 0.1, 0.565);
  add(new CylinderGeometry(0.07, 0.08, 0.07, 32), dark, 0, 0.225, 0.36);
  const k = Math.cbrt(tankLitres / 40);
  add(new RoundedBoxGeometry(0.54 * k, 0.42 * k, 0.5 * k, 8, 0.12 * k), tank, 0, 0.08, -0.06);
  add(new CylinderGeometry(0.095, 0.095, 0.045, 32), dark, 0, 0.08 + 0.21 * k + 0.015, -0.06);
  add(new RoundedBoxGeometry(0.3, 0.26, 0.2, 5, 0.04), shell, 0, 0.14, -0.44);
  add(new RoundedBoxGeometry(0.12, 0.018, 0.02, 2, 0.006), lime, 0, 0.2, -0.545);

  // Chi tiết nhìn thấy khi lại gần: mắt camera, ra-đa dò địa hình, quai pin, khe tản nhiệt, ăng-ten định vị.
  for (const side of [-1, 1]) {
    add(new CylinderGeometry(0.026, 0.026, 0.03, 24), metal, side * 0.06, 0.1, 0.575).rotation.x = Math.PI / 2;
    add(new SphereGeometry(0.019, 20, 12), dark, side * 0.06, 0.1, 0.586);
    rod(new Vector3(side * 0.11, 0.24, -0.5), new Vector3(side * 0.14, 0.47, -0.54), 0.009, 0.007, dark);
    add(new CylinderGeometry(0.03, 0.03, 0.022, 24), carbon, side * 0.14, 0.48, -0.541);
    add(new RoundedBoxGeometry(0.02, 0.05, 0.05, 2, 0.008), dark, side * 0.08, 0.285, -0.44);
  }
  add(new RoundedBoxGeometry(0.18, 0.022, 0.05, 3, 0.01), dark, 0, 0.315, -0.44);
  for (const y of [0.08, 0.11, 0.14]) add(new RoundedBoxGeometry(0.2, 0.01, 0.012, 1, 0.004), dark, 0, y, -0.541);
  add(new CylinderGeometry(0.075, 0.075, 0.07, 32), dark, 0, -0.1, 0.34);

  const reach = layout === 'hexa' ? 1.12 : 1.2;
  const bladeLength = layout === 'hexa' ? 0.5 : 0.66;
  const blade = new ExtrudeGeometry(bladeShape(bladeLength), { depth: 0.012, bevelEnabled: false, curveSegments: 24 });
  blade.rotateX(-Math.PI / 2);

  ARM_ANGLES[layout].forEach((deg, i) => {
    const a = (deg * Math.PI) / 180;
    const tip = new Vector3(Math.sin(a) * reach, 0.1, Math.cos(a) * reach);
    const root = new Vector3(Math.sin(a) * 0.2, 0.02, Math.cos(a) * 0.32);
    const elbow = root.clone().lerp(tip, 0.34);
    rod(root, elbow, 0.052, 0.046, shell);
    rod(elbow, tip, 0.036, 0.03, carbon);
    add(new CylinderGeometry(0.056, 0.056, 0.07, 24), dark, elbow.x, elbow.y, elbow.z).rotation.set(Math.PI / 2, 0, -a);
    add(new CylinderGeometry(0.078, 0.07, 0.13, 32), carbon, tip.x, tip.y + 0.03, tip.z);
    add(new CylinderGeometry(0.066, 0.078, 0.03, 32), metal, tip.x, tip.y + 0.11, tip.z);
    for (const dy of [0.005, 0.03, 0.055]) add(new CylinderGeometry(0.083, 0.083, 0.008, 32), dark, tip.x, tip.y + dy, tip.z);

    const spin = [0.5, 2.1, 1.2, 2.7, 0.2, 1.7][i]!;
    const levels = layout === 'quad-coaxial' ? [0.15, -0.09] : [0.15];
    levels.forEach((dy, level) => {
      const prop = new Group();
      prop.name = PROP;
      prop.position.set(tip.x, tip.y + dy, tip.z);
      prop.rotation.y = spin + level * 1.1;
      for (const turn of [0, Math.PI]) {
        const b = add(blade, dark, 0, 0, 0, prop);
        b.rotation.set(0.12, turn, 0, 'YXZ');
      }
      add(new CylinderGeometry(0.04, 0.045, 0.035, 24), metal, 0, 0.005, 0, prop);
      drone.add(prop);
    });

    // Vòi phun ly tâm nằm dưới các tay phía sau.
    if (Math.cos(a) < -0.1) {
      const y = tip.y - 0.42;
      const hose = new CatmullRomCurve3([
        new Vector3(Math.sin(a) * 0.24, 0.0, Math.cos(a) * 0.32),
        elbow.clone().add(new Vector3(0, -0.075, 0)),
        root.clone().lerp(tip, 0.7).add(new Vector3(0, -0.07, 0)),
        new Vector3(tip.x, tip.y - 0.12, tip.z),
      ]);
      add(new TubeGeometry(hose, 32, 0.011, 10), dark);
      rod(new Vector3(tip.x, tip.y - 0.03, tip.z), new Vector3(tip.x, y, tip.z), 0.014, 0.014, metal);
      add(new CylinderGeometry(0.03, 0.045, 0.08, 24), dark, tip.x, y, tip.z);
      add(new CylinderGeometry(0.062, 0.062, 0.012, 32), lime, tip.x, y - 0.045, tip.z);
    }
  });

  // Càng đáp.
  for (const side of [-1, 1]) {
    const foot = side * 0.42;
    for (const z of [0.26, -0.3]) {
      rod(new Vector3(side * 0.18, -0.04, z), new Vector3(foot, -0.5, z * 1.15), 0.02, 0.017, carbon);
    }
    rod(new Vector3(foot, -0.5, 0.5), new Vector3(foot, -0.5, -0.52), 0.02, 0.02, dark);
  }
  return drone;
}

export function disposeModel(group: Group) {
  group.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      (o.material as Material).dispose();
    }
  });
}
