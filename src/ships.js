import T from './three.js';
import { Parts } from './geometry.js';
import { coatShip } from './steel.js';
import { SHIPS } from './rules.mjs';

const steel = 0x819197,
  shadow = 0x364146,
  gunmetal = 0x526980,
  rim = 0xadb6b8,
  white = 0xf4f7e9,
  windowBlue = 0x10191e,
  brass = 0xffbf56,
  dark = 0x293e54;

// Paint, windows and instrument plates use just the exposed face. The
// rigging uses uncapped triangular spars instead of capped cylinders.
class Vessel extends Parts {
  constructor(miniature) {
    super();
    this.miniature = miniature;
  }
  shape(geo, col, x, y, z, w, h, d, rotation) {
    let index = geo.index.array;
    if (geo.type === 'BoxGeometry') {
      let face;
      if (h <= 0.047 && h <= w && h <= d) face = 2;
      else if (d <= 0.075 && d <= w && d < h) face = z >= 0 ? 4 : 5;
      else if (w < 0.036 && w <= h && w <= d) face = x >= 0 ? 0 : 1;
      if (face !== undefined) index = index.subarray(face * 6, face * 6 + 6);
    } else {
      const sides = geo.parameters.radialSegments;
      index = index.subarray(0, (rotation ? 6 : 9) * sides);
    }
    super.shape(geo, col, x, y, z, w, h, d, rotation, index);
  }
  cylinder(c, x, y, z, r, h, n = 12, taper = 1, rot) {
    if (this.miniature && r < 0.041) return;
    super.cylinder(c, x, y, z, r, h, rot ? 3 : Math.min(n, r < 0.18 ? 4 : 6), taper, rot);
  }
}

function hull(path, beam, scale = 1) {
  return path.map(([x, z]) => [x * scale, z * beam * scale]);
}
function deckhouse(b, x, y, z, w, h, d) {
  b.box(steel, x, y + h * 0.46, z, w * 0.94, h * 0.92, d * 0.92);
  b.box(rim, x, y + h, z, w, 0.038, d);
  b.box(windowBlue, x, y + h - 0.09, z, w * 0.96, 0.085, d * 0.95);
  for (const side of [-1, 1]) {
    for (let j = -2; j <= 2; j += 2)
      b.box(steel, x + j * w * 0.185, y + h - 0.09, z + side * d * 0.48, 0.024, 0.1, 0.025);
    b.box(gunmetal, x, y + 0.04, z + side * d * 0.46, w * 0.9, 0.04, 0.024);
  }
}
function mast(b, x, y, z, h) {
  for (const s of [-1, 1]) {
    b.rod(steel, [x - 0.16, y, z + 0.14 * s], [x, y + h * 0.8, z], 0.035);
    b.rod(dark, [x + 0.25, y, z + 0.15 * s], [x, y + h * 0.87, z], 0.016);
    b.rod(dark, [x - 0.5, y - 0.12, z + 0.3 * s], [x, y + h * 0.81, z], 0.009, 3);
    b.rod(shadow, [x, y + h * 0.29, z], [x, y + h * 0.54, z + s * 0.42], 0.016);
  }
  b.cylinder(rim, x, y + h * 0.56, z, 0.032, h * 1.12, 6, 0.45);
  b.box(steel, x, y + h * 0.54, z, 0.1, 0.042, 1.08);
  b.box(gunmetal, x, y + h * 0.8, z, 0.11, 0.16, 0.57, 0, 0.32);
  b.box(rim, x, y + h * 0.89, z, 0.11, 0.02, 0.57, 0, 0.32);
  b.box(brass, x, y + h * 1.13, z, 0.044, 0.045, 0.045);
  b.rod(dark, [x, y + h, z], [x, y + h * 1.28, z], 0.011, 4);
  for (const sign of [-1, 1]) {
    b.rod(shadow, [x, y + h * 0.36, z], [x, y + h * 0.36, z + sign * 0.61], 0.016, 5);
    b.rod(dark, [x, y + h * 0.36, z + sign * 0.57], [x, y + h * 0.73, z + sign * 0.57], 0.009, 4);
    b.rod(shadow, [x, y + h * 0.36, z + sign * 0.6], [x, y + h * 0.81, z], 0.008, 3);
    b.box(gunmetal, x, y + h * 0.69, z + sign * 0.16, 0.06, 0.042, 0.33);
  }
  b.box(0xb04b31, x - 0.13, y + h * 1.06, z, 0.224, 0.108, 0.022, 0, 0.21, 0.07);
}
function turret(b, x, y, s, r, n = 2) {
  b.cylinder(shadow, x, y + 0.065, 0, r, 0.13);
  b.cylinder(steel, x, y + 0.13 + r * 0.3, 0, r * 0.98, r * 0.62, 8, 0.77);
  b.box(rim, x, y + 0.14 + r * 0.55, 0, r * 1.28, 0.035, r * 1.32);
  b.box(gunmetal, x + s * r * 0.72, y + 0.14, 0, r * 0.5, 0.13, r * 1.29);
  for (let i = 0; i < n; i++) {
    const z = (i - (n - 1) / 2) * r * 0.39;
    b.rod(dark, [x, y + 0.164, z], [x + s * r * 3.4, y + 0.28, z], r * 0.102, 6);
    b.rod(steel, [x, y + 0.164, z], [x + s * r * 2.95, y + 0.26, z], r * 0.095, 6);
  }
}
function jet(b, x, z) {
  b.box(white, x, 0.682, z, 0.48, 0.058, 0.07);
  for (const side of [-1, 1]) {
    b.box(rim, x - 0.03, 0.68, z + side * 0.095, 0.14, 0.025, 0.19, 0, -side * 0.55);
    b.box(steel, x - 0.19, 0.706, z + side * 0.04, 0.1, 0.085, 0.025, side * 0.34);
  }
  b.box(windowBlue, x + 0.1, 0.715, z, 0.11, 0.02, 0.044);
}
function carrier(b) {
  const base = [
    [-4.72, -0.49],
    [-3.6, -0.59],
    [2, -0.56],
    [4.73, -0.18],
    [4.73, 0.18],
    [2, 0.56],
    [-3.6, 0.59],
    [-4.72, 0.49],
  ];
  b.loft(
    [
      [0, hull(base, 1, 0.96)],
      [0.52, base, gunmetal],
    ],
    steel
  );
  for (const s of [-1, 1])
    for (let x = -4; x < 4; x += 1.24) {
      b.box(steel, x, 0.425, s * 0.565, 0.43, 0.2, 0.21);
      b.box(dark, x, 0.51, s * 0.679, 0.36, 0.06, 0.04);
    }
  const deck = [
    [-5, -0.61],
    [-2.3, -0.81],
    [0.24, -0.94],
    [1.2, -0.94],
    [1.47, -0.57],
    [4.82, -0.51],
    [5, -0.44],
    [5, 0.43],
    [4.75, 0.49],
    [2.8, 0.49],
    [2.65, 0.68],
    [-1, 0.68],
    [-1.48, 0.54],
    [-4.7, 0.54],
    [-5, 0.38],
  ];
  b.loft(
    [
      [0.48, hull(deck, 1, 0.94)],
      [0.57, deck, shadow],
      [0.628, deck, rim],
    ],
    0x515b60
  );
  // Angled landing area, threshold markings, arresting wires and two catapults.
  for (const z of [-0.48, 0.035]) b.box(white, -1.88, 0.642, z, 6.19, 0.012, 0.028, 0, 0.115);
  for (let j = 0; j < 20; j++)
    b.box(white, -4.82 + 0.29 * j, 0.643, 0.105 - 0.0336 * j, 0.166, 0.014, 0.036, 0, 0.115);
  for (let j = 0; j < 4; j++) b.box(white, -4.93 + 0.062 * j, 0.643, 0.107, 0.037, 0.013, 0.44, 0, 0.115);
  for (let j = 0; j < 5; j++) b.box(dark, -4 + j * 0.245, 0.644, -0.002 - 0.028 * j, 0.033, 0.012, 0.48, 0, 0.115);
  for (const z of [-0.23, 0.19]) {
    b.box(shadow, 3.05, 0.641, z, 3.88, 0.014, 0.135);
    b.box(white, 3.05, 0.651, z, 3.7, 0.017, 0.043);
    b.box(brass, 4.7, 0.65, z, 0.18, 0.02, 0.146);
  }
  b.box(brass, 2.6, 0.65, 0, 4.67, 0.012, 0.027);
  for (let i = 0; i < 3; i++) jet(b, -2.04 + i * 0.52, -0.61 - i * 0.053);
  for (let i = 0; i < 3; i++) jet(b, -2 + i * 0.52, 0.298);
  b.box(gunmetal, 0.48, 0.821, 0.484, 1.83, 0.37, 0.35);
  deckhouse(b, 0.48, 1, 0.45, 1.55, 0.24, 0.45);
  deckhouse(b, 0.81, 1.24, 0.45, 0.84, 0.21, 0.42);
  b.cylinder(rim, 0.02, 1.38, 0.445, 0.14, 0.29);
  b.cylinder(dark, 0.02, 1.55, 0.445, 0.125, 0.07);
  mast(b, 0.52, 1.465, 0.43, 0.84);
  for (const s of [-1, 1]) {
    if (!b.miniature)
      for (let i = 0; i < 23; i += 2) {
        const x = -4.55 + i * 0.395;
        const z = s * (x < 1.24 ? (s < 0 ? 0.82 : 0.59) : 0.485);
        b.box(i % 2 ? shadow : gunmetal, x, 0.568, z, 0.32, 0.073, 0.106);
        b.box(0x202629, x, 0.448, z, 0.18, 0.065, 0.071);
        if (i % 5 === 0) b.box(0xe8bd60, x, 0.643, z, 0.215, 0.015, 0.034);
      }
    for (const x of [-3.4, -1.26, 2.52]) {
      b.box(shadow, x, 0.441, s * 0.636, 0.77, 0.135, 0.163);
      b.cylinder(steel, x, 0.62, s * 0.68, 0.092, 0.195, 8, 0.73);
    }
  }
  for (let j = 0; j < 22; j++) b.box(0xe0a453, -4.5 + j * 0.29, 0.643, 0.366, 0.146, 0.012, 0.024);
  b.rod(gunmetal, [-4.46, 0.66, 0.5], [-4.6, 1.12, 0.69], 0.012);
  for (const x of [-4.5, -2, 3.4]) b.box(steel, x, 0.45, 0.6, 0.33, 0.18, 0.25);
}
function submarine(b) {
  // Rounded casing with tapered tail and a separate sail and hydroplanes.
  const sections = [
    [-5, 0.05],
    [-4.2, 0.29],
    [-3, 0.59],
    [-2, 0.69],
    [2.86, 0.69],
    [3.94, 0.59],
    [4.54, 0.42],
    [4.92, 0.2],
    [5, 0.03],
  ];
  const curve = sections.concat(
    sections
      .slice()
      .reverse()
      .map(([x, z]) => [x, -z])
  );
  b.loft(
    [
      [0.02, curve],
      [0.29, hull(curve, 0.89), 0x455b6d],
      [0.46, hull(curve, 0.58, 0.97), 0x728599],
      [0.53, hull(curve, 0.46, 0.95), steel],
    ],
    0x3c484d
  );
  b.box(gunmetal, 0.96, 0.81, 0, 1.4, 0.62, 0.36);
  b.box(shadow, 0.98, 1.14, 0, 1.3, 0.07, 0.32);
  b.box(steel, 1.21, 0.9, 0, 0.41, 0.095, 1.62);
  for (const x of [0.65, 0.91, 1.32]) b.cylinder(rim, x, 1.32, 0, 0.036, x === 0.91 ? 0.65 : 0.43);
  b.box(steel, -4.24, 0.21, 0, 0.62, 0.12, 1.74);
  b.box(gunmetal, -4.12, 0.44, 0, 0.58, 0.8, 0.14);
  b.cylinder(rim, 3.52, 0.536, 0, 0.17, 0.042);
  for (let i = 0; i < 6; i++) b.box(shadow, -2.47 + i * 0.34, 0.54, 0, 0.24, 0.045, 0.45);
}
function surfaceShip(b, type) {
  const heavy = type === 'battleship',
    light = type === 'destroyer';
  const beam = heavy ? 0.79 : light ? 0.93 : 0.74;
  const hullPlan = [
    [-5, -0.68],
    [-4.5, -0.9],
    [-2.5, -1],
    [1.65, -1],
    [3.2, -0.8],
    [4.42, -0.38],
    [5, 0],
    [4.42, 0.38],
    [3.2, 0.8],
    [1.65, 1],
    [-2.5, 1],
    [-4.5, 0.9],
    [-5, 0.68],
  ];
  const ring = (m, s = 1) => hull(hullPlan, m * beam, s);
  b.loft(
    [
      [0, ring(0.84, 0.97)],
      [0.12, ring(0.92, 0.98), dark],
      [0.42, ring(1), steel],
      [0.48, ring(1.01), rim],
      [0.494, ring(0.92, 0.984), shadow],
    ],
    0x6a7479
  );
  b.box(steel, -0.21, 0.63, 0, 4.98, 0.29, beam * 1.56);
  b.box(shadow, -0.21, 0.795, 0, 5.02, 0.06, beam * 1.61);
  if (!light && !b.miniature)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 14; i += 2) b.box(shadow, -3.85 + i * 0.47, 0.414, side * beam * 0.89, 0.13, 0.05, 0.075);
      for (let i = 0; i < 5; i++) {
        b.box(rim, -2 + i * 0.91, 0.827, side * beam * 0.774, 0.54, 0.085, 0.106);
        b.box(gunmetal, -2 + i * 0.91, 0.88, side * beam * 0.774, 0.38, 0.04, 0.068);
      }
      if (heavy)
        for (const x of [-3.77, -2.4, 0.1, 2.72]) b.cylinder(rim, x, 0.572, side * beam * 0.71, 0.09, 0.16, 8);
      if (heavy) for (const x of [-2.09, 0.36]) b.cylinder(steel, x, 1.01, side * beam * 0.59, 0.16, 0.45, 8, 0.7);
    }
  deckhouse(b, 1, 0.81, 0, 1.83, 0.43, beam * 1.34);
  deckhouse(b, 0.92, 1.27, 0, 1.34, 0.33, beam * 1.2);
  deckhouse(b, 1.13, 1.63, 0, 0.78, 0.283, beam * 1.36);
  mast(b, 0.76, 1.91, 0, heavy ? 1.33 : 1.64);
  deckhouse(b, -1.76, 0.82, 0, 1.16, 0.23, beam * 1.37);
  b.cylinder(gunmetal, -1.79, 1.26, 0, 0.31, 0.46, 8, 0.81);
  b.cylinder(rim, -1.79, 1.54, 0, 0.26, 0.13);
  if (heavy) mast(b, -1.78, 1.61, 0, 0.97);
  for (const x of heavy ? [-1, -0.27] : [-0.57]) {
    b.box(steel, x, 1.23, 0, 0.56, 0.89, 0.73, 0, 0, 0.143);
    b.box(dark, x - 0.063, 1.67, 0, 0.568, 0.12, 0.74);
    for (const side of [-1, 1]) b.cylinder(shadow, x - 0.066, 1.74, side * 0.15, 0.138, 0.06);
  }
  turret(b, 3.4, 0.502, 1, heavy ? 0.405 : 0.32, heavy ? 3 : 1);
  if (heavy) {
    turret(b, 2.37, 0.82, 1, 0.376, 3);
    turret(b, -3.36, 0.5, -1, 0.386, 3);
  } else if (light) {
    // Twin box launchers abaft the superstructure.
    for (const side of [-1, 1]) {
      b.box(gunmetal, -3.12, 0.635, side * 0.33, 1.4, 0.31, 0.53);
      b.box(steel, -3.15, 0.92, side * 0.33, 1.33, 0.44, 0.51, 0, 0, -0.13);
      b.box(dark, -3.815, 1.01, side * 0.33, 0.04, 0.387, 0.49, 0, 0, -0.13);
    }
  } else {
    for (let k = 0; k < 4; k++)
      for (let j = 0; j < 3; j++) b.box(steel, 2.05 + k * 0.227, 0.84, -0.26 + j * 0.258, 0.194, 0.08, 0.22);
    for (const side of [-1, 1]) {
      b.box(white, -3.77, 0.505, side * 0.25, 0.6, 0.018, 0.065);
      b.box(white, -3.77 + side * 0.63, 0.505, 0, 0.04, 0.018, 0.88);
      b.box(white, -3.77, 0.505, side * 0.44, 1.3, 0.018, 0.044);
    }
    b.box(white, -3.77, 0.51, 0, 0.075, 0.02, 0.49);
    if (!light) turret(b, -2.69, 0.635, -1, 0.232);
  }
  // Cantilevered catwalks, boat cradles, AA mounts and bridge wings.
  for (const side of [-1, 1]) {
    const z = side * beam;
    b.rod(shadow, [-2.44, 0.82, z * 0.858], [2.17, 0.82, z * 0.858], 0.028, 5);
    b.rod(steel, [-4.49, 0.635, z * 0.89], [2.68, 0.635, z * 0.89], 0.008, 4);
    b.rod(steel, [2.68, 0.635, z * 0.89], [4.84, 0.635, z * 0.13], 0.008, 4);
    if (!b.miniature && !light)
      for (let j = 0; j < 26; j += 2) {
        const x = -4.47 + j * 0.282;
        b.box(steel, x, 0.558, z * 0.89, 0.016, 0.18, 0.015);
        b.box(dark, x, 0.34, z * (0.992 - Math.max(0, -x - 2.48, x - 1.66) * 0.058), 0.045, 0.045, 0.019);
      }
    b.box(gunmetal, 0.9, 1.262, z * 0.712, 1.27, 0.05, 0.24);
    if (heavy && !b.miniature)
      for (let i = 0; i < 3; i++) {
        const x = -2.36 + i * 0.31;
        b.cylinder(shadow, x, 0.935, z * 0.57, 0.112, 0.19, 9);
        b.cylinder(rim, x, 1.041, z * 0.57, 0.114, 0.028, 9);
      }
    b.box(shadow, -0.5, 0.871, z * 0.721, 1.12, 0.079, 0.14);
    b.rod(rim, [-0.86, 0.977, z * 0.725], [-0.2, 0.977, z * 0.725], 0.089, 8);
    b.rod(steel, [-1, 0.86, z * 0.76], [-1, 1.16, z * 0.76], 0.028);
    if (heavy && !b.miniature)
      for (const x of [0.01, 1.95]) {
        b.cylinder(shadow, x, 0.974, z * 0.74, 0.151, 0.17, 8);
        b.cylinder(steel, x, 1.092, z * 0.74, 0.131, 0.092, 8);
        b.rod(dark, [x, 1.125, z * 0.74], [x + 0.17, 1.237, z * 1.01], 0.017);
      }
    for (const x of [-1.09, 0.21, 1.93]) {
      b.rod(dark, [x, 1.19, z * 0.44], [x, 2.24, z * 0.44], 0.011, 4);
    }
    b.rod(dark, [0.76, 2.75, 0], [-1.79, 2.24, side * 0.12], 0.009, 4);
    b.rod(dark, [-1.79, 2.24, side * 0.12], [-4.77, 0.985, 0], 0.007, 4);
    b.rod(dark, [0.76, 2.75, 0], [4.56, 1.056, 0], 0.007, 4);
    b.rod(dark, [3.81, 0.52, z * 0.27], [4.63, 0.52, z * 0.15], 0.023);
  }
  for (const x of [-4.77, 4.56]) b.cylinder(steel, x, 0.774, 0, 0.026, 0.59);
}

export function buildShips(miniature = false) {
  return SHIPS.map(({ id }) => {
    const parts = new Vessel(miniature);
    if (id === 'carrier') carrier(parts);
    else if (id === 'submarine') submarine(parts);
    else surfaceShip(parts, id);
    const geo = parts.finish();
    // Lower the freeboard and masts on the full scale hulls.
    geo.scale(1, id === 'carrier' ? 0.91 : 0.845, 1);
    return geo;
  });
}

export function fleetModel(geo, lights = false) {
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    specular: lights ? 0x292322 : 0x384f59,
    shininess: 23,
  });
  return new T.Mesh(geo, coatShip(material, geo));
}
