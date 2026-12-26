import T from './three.js';

// Build static details in a single vertex-coloured mesh instead of submitting a
// draw call per vent, antenna or rivet. World coordinates are Y-up.
const cube = new T.BoxGeometry(1, 1, 1);
const cylinders = new Map();
const swatch = new T.Color(),
  point = new T.Vector3(),
  up = new T.Vector3(0, 1, 0);
export class Parts {
  positions = [];
  colors = [];

  vertex(x, y, z) {
    this.positions.push(x, y, z);
    this.colors.push(swatch.r, swatch.g, swatch.b);
  }
  shape(geo, col, x, y, z, w, h, d, rot) {
    swatch.set(col);
    const v = geo.attributes.position,
      idx = geo.index.array;
    for (let k = 0; k < idx.length; k++) {
      point.fromBufferAttribute(v, idx[k]);
      point.x *= w;
      point.y *= h;
      point.z *= d;
      if (rot) point.applyQuaternion(rot);
      this.vertex(point.x + x, point.y + y, point.z + z);
    }
  }
  box(c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const rotation = rx || ry || rz ? new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)) : null;
    this.shape(cube, c, x, y, z, w, h, d, rotation);
  }
  cylinder(c, x, y, z, r, h, segments = 12, topScale = 1, rotation) {
    const key = segments + ',' + topScale;
    if (!cylinders.has(key)) cylinders.set(key, new T.CylinderGeometry(topScale, 1, 1, segments));
    this.shape(cylinders.get(key), c, x, y, z, r, h, r, rotation);
  }
  rod(c, a, b, r, sides = 6) {
    const v = new T.Vector3().subVectors(new T.Vector3(...b), new T.Vector3(...a));
    const len = v.length(),
      q = new T.Quaternion().setFromUnitVectors(up, v.normalize());
    this.cylinder(c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, len, sides, 1, q);
  }
  // sections = [height, points in the XZ plane, side colour leading up to this ring].
  loft(sections, cap) {
    for (let j = 1; j < sections.length; j++) {
      const [y0, p] = sections[j - 1],
        [y1, q, c] = sections[j];
      for (let i = 0; i < p.length; i++) {
        const k = (i + 1) % p.length;
        swatch.set(c);
        this.vertex(p[i][0], y0, p[i][1]);
        this.vertex(q[i][0], y1, q[i][1]);
        this.vertex(p[k][0], y0, p[k][1]);
        this.vertex(q[i][0], y1, q[i][1]);
        this.vertex(q[k][0], y1, q[k][1]);
        this.vertex(p[k][0], y0, p[k][1]);
      }
    }
    const [y, p] = sections[sections.length - 1];
    swatch.set(cap);
    for (let i = 1; i < p.length - 1; i++) {
      for (const k of [0, i + 1, i]) this.vertex(p[k][0], y, p[k][1]);
    }
  }
  finish() {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geo.computeVertexNormals();
    return geo;
  }
}

export function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function seedRandom(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function noiseMap() {
  const data = new Uint8Array(256 * 256 * 4);
  const random = seedRandom(7532);
  for (let i = 0; i < data.length; i++) data[i] = random() * 256;
  const map = new T.DataTexture(data, 256, 256);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}
