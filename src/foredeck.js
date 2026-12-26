import T from './three.js';
import { Parts, seedRandom, canvasTexture } from './geometry.js';
import { weatherSteel } from './steel.js';

// A continuous forecastle, from the bridge coaming to the stem.
export function foredeck() {
  const p = new Parts(),
    b = new Parts();
  const plate = 0x505b5f,
    paint = 0x76848a,
    iron = 0x2b343a,
    dark = 0x101518;
  const rand = seedRandom(306);
  const width = (z) => 8.42 * Math.sqrt(Math.max(0, 1 - Math.pow((z - 6) / 63, 3.8)));
  const path = [];
  for (let i = 0; i <= 42; i++) {
    const z = 6 + (63 * i) / 42;
    path.push([width(z), -z]);
  }
  path.reverse();
  path.push(
    ...path
      .slice(1)
      .reverse()
      .map(([x, z]) => [-x, z])
  );
  p.loft(
    [
      [-1, path.map(([x, z]) => [x * 0.74, z * 0.94])],
      [2.42, path, iron],
      [2.54, path, paint],
    ],
    plate
  );
  for (let i = 8; i <= 67; i += 3) {
    const w = width(i);
    p.box(iron, 0, 2.55, -i, w * 2, 0.016, 0.023);
  }
  for (const side of [-1, 1]) {
    let prev;
    for (let i = 8; i < 70; i += 2) {
      const x = side * (width(i) - 0.16);
      p.cylinder(paint, x, 3.07, -i, 0.041, 1.14, 6);
      p.cylinder(iron, x, 2.62, -i, 0.092, 0.15, 6);
      if (prev)
        for (const y of [2.61, 3.06, 3.55])
          p.rod(y > 3.3 ? paint : iron, [prev, y, -i + 2], [x, y, -i], y === 3.55 ? 0.032 : 0.023, 5);
      prev = x;
      if (i % 8 === 0) {
        const z = -i;
        p.box(0x343a3d, x * 0.78, 2.63, z, 0.86, 0.17, 1.85);
        for (const d of [-0.48, 0.48]) {
          p.cylinder(dark, x * 0.78, 2.94, z + d, 0.2, 0.55, 10);
          p.cylinder(plate, x * 0.78, 3.22, z + d, 0.24, 0.05, 10);
        }
      }
    }
    const x = side * 5.41;
    for (let i = 10; i < 52; i += 3) p.box(0xb7a27b, x, 2.56, -i, 0.101, 0.012, 2.78);
    for (let j = 0; j < 110; j++) {
      const z = -(42 + j * 0.159);
      p.box(
        j % 2 ? iron : dark,
        side * (2.17 + j * 0.017),
        2.67,
        z,
        0.22 + rand() * 0.05,
        0.142,
        0.158,
        0,
        0,
        (j % 2) * 0.8
      );
    }
    for (const z of [-43, -56]) {
      p.cylinder(iron, side * 2.56, 2.67, z, 0.81, 0.18);
      p.cylinder(dark, side * 2.56, 3.03, z, 0.55, 0.82);
      p.cylinder(plate, side * 2.56, 3.49, z, 0.76, 0.11);
    }
    for (const z of [-17, -22, -27, -36]) {
      p.box(dark, side * 6.2, 2.61, z, 0.93, 0.135, 1.68);
      p.box(paint, side * 6.2, 2.73, z, 0.85, 0.12, 1.49);
    }
  }
  p.cylinder(iron, 0, 4.67, -67.3, 0.076, 4.52, 8, 0.56);
  p.cylinder(paint, 0, 6.95, -67.3, 0.12, 0.21);
  for (const s of [-1, 1]) p.rod(iron, [0, 5.98, -67.3], [s * 2.25, 2.6, -64.8], 0.018, 4);
  const housing = [
    [-3.98, 3.31],
    [-4.24, 0.48],
    [-3.29, -3.22],
    [-2.45, -3.81],
    [2.45, -3.81],
    [3.29, -3.22],
    [4.24, 0.48],
    [3.98, 3.31],
  ];
  // Rotate order to keep cap normals pointing upward.
  const rim = (scale) => housing.map(([x, z]) => [x * scale, z * scale]);
  b.cylinder(iron, 0, 2.83, 0, 4.2, 0.58, 40);
  b.cylinder(paint, 0, 3.16, 0, 4.14, 0.14, 40);
  b.cylinder(dark, 0, 3.29, 0, 3.84, 0.14, 40);
  b.loft(
    [
      [3.37, rim(1)],
      [3.54, rim(1), dark],
      [5.98, rim(0.89), paint],
      [6.045, rim(0.872), plate],
      [6.09, rim(0.863), paint],
    ],
    plate
  );
  b.box(iron, 0, 6.12, 0.5, 6.37, 0.07, 4.07);
  b.box(paint, 0, 6.17, 0.5, 6.29, 0.055, 3.96);
  for (let i = 0; i < 5; i++) b.box(plate, -2.4 + i * 1.2, 6.208, 0.49, 0.024, 0.015, 3.86);
  for (const x of [-1.51, 0, 1.51]) {
    const base = [x, 4.84, -2.65],
      end = [x, 7.13, -18.74];
    const rod = (a, e, r, c) =>
      b.rod(
        c,
        base.map((v, j) => v + (end[j] - v) * a),
        base.map((v, j) => v + (end[j] - v) * e),
        r,
        28
      );
    rod(0, 1, 0.33, plate);
    rod(0, 0.19, 0.63, dark);
    rod(0.14, 0.35, 0.515, iron);
    rod(0.35, 0.64, 0.402, paint);
    rod(0.978, 1, 0.38, iron);
    for (const t of [0.15, 0.18, 0.32, 0.345, 0.63, 0.95])
      rod(t, t + 0.008, t < 0.35 ? 0.54 : t < 0.65 ? 0.426 : 0.36, iron);
    b.box(iron, x, 6.236, 1.28, 1.12, 0.087, 1.06);
    b.box(plate, x, 6.305, 1.28, 1.01, 0.054, 0.98);
    for (const s of [-1, 1]) b.box(paint, x + 0.46 * s, 6.369, 1.28, 0.06, 0.038, 0.59);
  }
  for (const side of [-1, 1]) {
    b.box(iron, side * 3.89, 5.23, 0.1, 0.81, 0.87, 2.58);
    b.box(paint, side * 3.89, 5.7, 0.1, 0.92, 0.095, 2.72);
    b.box(iron, side * 2.8, 4.62, 3.24, 0.41, 1.63, 0.13);
    for (let j = 0; j < 18; j++) {
      b.cylinder(plate, side * 3.06, 6.246, -1.34 + 0.21 * j, 0.038, 0.04, 6);
    }
    for (let j = 0; j < 8; j++) b.box(dark, side * 1.84, 5.14 - j * 0.111, 3.21, 1.12, 0.055, 0.16);
  }
  // Rear turret fittings, inspection door, handles, hinges and ladder.
  b.box(iron, 0, 4.52, 3.302, 1.25, 1.85, 0.087, -0.13);
  b.box(plate, 0, 4.52, 3.36, 1.12, 1.71, 0.069, -0.13);
  for (const y of [3.92, 4.51, 5.1]) {
    b.box(paint, -0.534, y, 3.42 - (y - 4.52) * 0.13, 0.14, 0.06, 0.077);
    b.rod(iron, [0.356, y, 3.47 - (y - 4.52) * 0.13], [0.58, y, 3.49 - (y - 4.52) * 0.13], 0.025);
  }
  b.box(0x9b7848, 0, 5.14, 3.347, 0.41, 0.126, 0.034);
  for (const x of [-3.34, -2.84]) b.rod(plate, [x, 3.47, 3.68], [x, 6.37, 3.31], 0.041, 7);
  for (let j = 0; j < 10; j++) {
    b.rod(paint, [-3.34, 3.63 + 0.278 * j, 3.66 - j * 0.036], [-2.84, 3.63 + 0.278 * j, 3.66 - j * 0.036], 0.023);
  }
  for (const side of [-1, 1]) {
    b.rod(iron, [side * 0.89, 5.961, 3.136], [side * 3.17, 5.961, 3.136], 0.031);
    for (const x of [0.89, 1.97, 3.17]) b.rod(plate, [x * side, 5.961, 3.135], [x * side, 5.938, 2.95], 0.022);
  }
  const material = weatherSteel(
    new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, shininess: 38, specular: 0x7a7668 }),
    0.84,
    1.3
  );
  const group = new T.Mesh(p.finish(), material);
  // Cast from the fixed mounting onto the steel deck. Soften the long
  // shadow with distance from the turntable.
  const occlusion = canvasTexture(256, 512, (c) => {
    c.translate(128, 256);
    c.scale(16, 16);
    c.beginPath();
    c.moveTo(-4, -0.8);
    c.lineTo(3.44, -0.74);
    c.lineTo(7.48, 15.83);
    c.lineTo(-1.6, 15.83);
    c.closePath();
    const g = c.createLinearGradient(0, 0, 0, 16);
    g.addColorStop(0, '#070e19af');
    g.addColorStop(1, '#0c101a00');
    c.fillStyle = g;
    c.fill();
    const base = c.createRadialGradient(0, 0, 3.9, 0, 0, 5.39);
    base.addColorStop(0, '#010508ec');
    base.addColorStop(1, '#01050800');
    c.fillStyle = base;
    c.fillRect(-7, -7, 14, 14);
  });
  const shadow = new T.Mesh(
    new T.PlaneGeometry(16, 32),
    new T.MeshBasicMaterial({ map: occlusion, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 2.589, -31.6);
  group.add(shadow);
  const turret = new T.Mesh(b.finish(), material);
  turret.position.set(0, 0, -31.6);
  turret.rotation.y = -0.218;
  group.add(turret);
  // Fit the forecastle into the 19.6 metres between the stem and bridge.
  // The waist and stern run beneath and behind the superstructure.
  group.scale.set(7 / 8.42, 1, 19.6 / 63);
  group.position.set(0, 7 - 2.54, 8 + 69 * group.scale.z);
  turret.scale.z = 1.64;
  const aft = new T.Mesh(new T.BoxGeometry(14, 8, 32.4), new T.MeshPhongMaterial({ color: plate }));
  aft.position.set(0, 3, 43.8);
  const vessel = new T.Group();
  vessel.add(group, aft);
  return vessel;
}
