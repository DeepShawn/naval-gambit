import T from './three.js';
import { HELM, station } from './deployment.mjs';
import { Stations } from './stations.js';
import { helm } from './helm.js';
import { windscreen } from './windscreen.js';
import { foredeck } from './foredeck.js';
import { weatherSteel } from './steel.js';
import { Parts, canvasTexture, seedRandom } from './geometry.js';
import { horizon } from './horizon.js';
import { fleetModel } from './ships.js';
import { SHIPS, cells } from './rules.mjs';
import { HIT, key } from './battle.mjs';
import { deckFire } from './deck-fire.js';

const tau = Math.PI * 2;
function instruments(variant) {
  return canvasTexture(1024, 512, (c, w, h) => {
    const rnd = seedRandom(144 + variant);
    const rect = (color, x, y, w, h) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    };
    function circle(x, y, r, fill, stroke, line = 2) {
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      c.fillStyle = fill;
      c.fill();
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = line;
        c.stroke();
      }
    }
    const line = (x, y, X, Y, color, l = 2) => {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.lineWidth = l;
      c.strokeStyle = color;
      c.stroke();
    };
    const type = (str, x, y, size, color = '#8fa9ac') => {
      c.font = 'bold ' + size + 'px monospace';
      c.fillStyle = color;
      c.fillText(str, x, y);
    };
    function lamp(x, y, on) {
      const color = on === 2 ? '#ffae4f' : on ? '#5ceae1' : '#193749';
      rect('#050a10', x - 3, y - 4, 25, 18);
      c.shadowColor = color;
      c.shadowBlur = on ? 18 : 0;
      rect(color, x, y, 19, 9);
      c.shadowBlur = 0;
      if (on) rect('#ffffdd', x + 2, y + 1, 15, 2);
    }
    function gauge(x, y, r) {
      circle(x, y, r + 6, '#02090e', '#455666', 4);
      circle(x, y, r, '#111b27', '#07131c', 5);
      for (let i = 0; i < 39; i++) {
        const a = 2.3 + i * 0.124,
          b = r * (i % 4 ? 0.8 : 0.7);
        line(
          x + Math.cos(a) * r * 0.9,
          y + Math.sin(a) * r * 0.9,
          x + Math.cos(a) * b,
          y + Math.sin(a) * b,
          i > 31 ? '#fc8952' : '#b3d2da',
          i % 4 ? 2 : 4
        );
      }
      let a = 3.1 + rnd() * 2.67;
      line(x, y, x + Math.cos(a) * 0.8 * r, y + Math.sin(a) * 0.8 * r, '#ffae67', 4);
      circle(x, y, 7, '#9ea2a2');
      type('RPM', x - 14, y + r * 0.53, 15);
    }
    const dialX = variant === 1 ? 776 : 242;
    const ox = variant === 1 ? 2 : 503;
    rect('#202e39', 0, 0, w, h);
    rect('#0c1721', 4, 4, w - 8, h - 8);
    for (const x of [14, w - 14])
      for (const y of [14, h - 14]) {
        circle(x, y, 6, '#435662');
        line(x - 4, y + 1, x + 4, y - 1, '#081728', 3);
      }
    rect('#233543', dialX - 214, 24, 428, 454);
    rect('#040c15', dialX - 210, 28, 420, 446);
    type(['SURFACE  /  RADAR', 'GUN  /  CONTROL', 'NAVIGATION'][variant], dialX - 183, 63, 17, '#51cec8');
    if (variant === 2) {
      type('GPS   /   NAV', dialX - 182, 97, 16, '#78c5d7');
      rect('#081c26', dialX - 186, 120, 372, 264);
      for (let i = 0; i < 11; i++) line(dialX - 180 + i * 36, 120, dialX - 180 + i * 36, 384, '#193b49');
      for (let i = 0; i < 8; i++) line(dialX - 180, 121 + i * 37, dialX + 180, 121 + i * 37, '#193b49');
      line(dialX - 160, 310, dialX - 32, 260, '#47949a', 4);
      line(dialX - 32, 260, dialX + 82, 141, '#47949a', 4);
      for (let i = 0; i < 4; i++) circle(dialX - 32, 260, 22 * i + 8, 'transparent', '#57a6a3');
      circle(dialX - 32, 260, 6, '#ffba65');
      type('NAV  01        14.8 KN', dialX - 184, 418, 20, '#90e6e4');
    } else if (variant !== 1) {
      c.save();
      c.translate(dialX, 258);
      circle(0, 0, 176, '#02161d', '#164b50', 7);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 175);
      g.addColorStop(0, '#11544e');
      g.addColorStop(1, '#03272e');
      circle(0, 0, 171, g);
      for (let i = 0; i < 6; i++) circle(0, 0, i * 34, 'transparent', '#37807b');
      for (let j = 0; j < 96; j++) {
        c.rotate(tau / 96);
        line(0, j % 12 === 0 ? 0 : j % 4 === 0 ? 154 : 164, 0, 170, '#418c86', 1.7);
      }
      for (let j = 0; j < 65; j++) {
        c.rotate(0.013);
        line(0, 0, 0, -169, 'rgba(54,251,196,' + j / 275 + ')', 2.4);
      }
      line(0, 0, 0, -169, '#98fff1');
      for (let i = 0; i < 19; i++) circle(rnd() * 217 - 110, rnd() * 220 - 110, 2.5, '#89f9c8');
      c.restore();
    } else {
      for (let i = 0; i < 3; i++) {
        gauge(dialX - 121 + 121 * i, 152, 49);
        for (let j = 0; j < 10; j++) {
          rect('#142935', dialX - 165 + 121 * i, 231 + j * 17, 90, 12);
          rect(j < 2 ? '#ed8849' : '#5ecac4', dialX - 165 + 121 * i, 231 + j * 17, rnd() * 86, 12);
        }
      }
    }
    type('HDG   000°                 AUTO', dialX - 181, 457, 19, '#74e8dc');
    for (let i = 0; i < 3; i++) {
      const x = ox + 44 + i * 148;
      gauge(x + 61, 121, 55);
      rect('#172633', x, 215, 130, 226);
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 4; k++) {
          lamp(x + 9 + k * 31, 231 + j * 27, rnd() > 0.74 ? (rnd() > 0.68 ? 2 : 1) : 0);
        }
      circle(x + 63, 384, 34, '#050a11', '#293c47', 4);
      circle(x + 63, 384, 27, '#253033', '#071118', 5);
      line(x + 55, 360, x + 63, 381, '#aebfbe', 5);
    }
  });
}
function plane(texture, width, height, x, y, z, angle = 0) {
  const mesh = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map: texture }));
  mesh.rotation.x = angle;
  mesh.position.set(x, y, z);
  return mesh;
}

function aftStations(scene, metal, bulbs) {
  // Watertight hatch and a pair of radar stations behind the commander.
  const steel = 0x5d7181,
    trim = 0x344756,
    seal = 0x11212c;
  metal.box(seal, 0, 8.27, 4.36, 1.86, 4.36, 0.23);
  metal.box(steel, 0, 8.23, 4.22, 1.73, 4.15, 0.18);
  metal.box(seal, 0, 8.23, 4.116, 1.54, 3.98, 0.05);
  metal.box(0x506774, 0, 8.23, 4.065, 1.46, 3.87, 0.09);
  metal.box(trim, 0, 8.076, 4.013, 1.25, 3.28, 0.036);
  for (let k = 0; k < 3; k++) {
    metal.box(steel, -0.74, 6.74 + k * 1.43, 4.012, 0.26, 0.16, 0.14);
    metal.box(steel, 0.71, 6.74 + k * 1.43, 4.017, 0.19, 0.12, 0.16);
  }
  const tilt = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2);
  metal.cylinder(seal, 0, 9.2, 3.99, 0.377, 0.09, 28, 1, tilt);
  metal.cylinder(steel, 0, 9.2, 3.94, 0.319, 0.09, 28, 1, tilt);
  bulbs.cylinder(0x112331, 0, 9.2, 3.89, 0.277, 0.036, 28, 1, tilt);
  metal.cylinder(steel, 0, 8.05, 3.89, 0.084, 0.29, 12, 1, tilt);
  const rim = (a) => [0.347 * Math.cos(a), 8.05 + 0.347 * Math.sin(a), 3.76];
  for (let k = 0; k < 24; k++) {
    const endpoint = rim((k * tau) / 24);
    metal.rod(0xdf8851, endpoint, rim(((k + 1) * tau) / 24), 0.034);
    if (k % 6 === 0) metal.rod(steel, [0, 8.05, 3.76], endpoint, 0.025);
  }
  const label = canvasTexture(512, 112, (c, w, h) => {
    c.fillStyle = '#05141d';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#b2d2d4';
    c.font = 'bold 56px sans-serif';
    c.textAlign = 'center';
    c.fillText('舰 桥   /   01', 256, 78);
    c.fillStyle = '#ffaf58';
    for (let i = 0; i < 4; i++) {
      c.fillRect(13 + i * 16, 29, 8, 54);
      c.fillRect(442 + i * 16, 29, 8, 54);
    }
  });
  const plaque = plane(label, 1.47, 0.32, 0, 10.65, 4.2);
  plaque.rotation.y = Math.PI;
  scene.add(plaque);
  for (const sign of [-1, 1]) {
    const x = sign * 2.55;
    metal.box(trim, x, 7.85, 4.03, 3.25, 1.54, 0.85);
    metal.box(steel, x, 8.55, 3.872, 3.28, 0.12, 1.16);
    metal.box(seal, x, 8.645, 3.78, 3.19, 0.067, 0.81);
    bulbs.box(0x417381, x, 8.567, 3.284, 2.86, 0.02, 0.018);
    for (let k = 0; k < 9; k++) metal.box(0x425761, x - 0.68 + 0.17 * k, 8.693, 3.669, 0.123, 0.037, 0.24);
    metal.cylinder(trim, x, 6.61, 2.326, 0.154, 1.11);
    metal.cylinder(steel, x, 6.117, 2.326, 0.531, 0.125);
    metal.box(trim, x, 7.14, 2.35, 1.12, 0.22, 0.98);
    metal.box(seal, x, 7.31, 2.35, 1.11, 0.21, 0.89);
    metal.box(trim, x, 7.95, 1.93, 1.14, 1.36, 0.31, -0.098);
    metal.box(seal, x, 8, 1.91, 1.02, 1.14, 0.32, -0.098);
    metal.box(trim, x, 8.83, 1.84, 0.85, 0.397, 0.29, -0.09);
    for (const side of [-1, 1]) {
      metal.cylinder(steel, x + side * 0.256, 8.63, 1.85, 0.032, 0.31);
      metal.box(trim, x + side * 0.57, 7.55, 2.22, 0.097, 0.71, 0.13);
      metal.box(seal, x + side * 0.57, 7.923, 2.38, 0.18, 0.133, 0.79);
    }
    for (let k = 0; k < 5; k++) {
      const z = 1.42 * k - 2.85;
      metal.box(trim, sign * 4.38, 7.16, z, 0.26, 1.81, 1.37);
      metal.box(seal, sign * 4.239, 7.51, z, 0.072, 0.81, 1.21);
      for (let j = 0; j < 5; j++) metal.box(steel, sign * 4.177, 7.21 + 0.146 * j, z, 0.064, 0.036, 1.11);
      metal.box(seal, sign * 4.188, 6.71, z, 0.176, 0.082, 0.37);
    }
    metal.rod(steel, [sign * 3.85, 8.02, -2.81], [sign * 3.85, 8.02, 3.53], 0.05);
    for (const z of [-2.78, -1.3, 0.22, 1.77, 3.49])
      metal.rod(steel, [sign * 3.86, 8.02, z], [sign * 4.29, 8.02, z], 0.041);
    for (const z of [-1.45, 1.73]) {
      metal.box(seal, sign * 4.45, 9.95, z, 0.091, 3.03, 0.124);
      for (let j = 0; j < 7; j++) metal.box(steel, sign * 4.397, 8.695 + j * 0.4, z, 0.042, 0.04, 0.04);
    }
    for (const z of [-2.4, -0.18, 2.01, 4.21]) {
      metal.box(trim, x, 11.401, z, 2.2, 0.122, 0.41);
      bulbs.box(0x93c8d2, x, 11.331, z, 2.09, 0.052, 0.288);
    }
  }
}

function cabin(scene) {
  const displays = [];
  const textures = [instruments(0), instruments(1), instruments(2)];
  function addDisplay(screen, dim) {
    displays.push({ screen, dim });
    scene.add(screen);
  }
  const metal = new Parts(),
    bulbs = new Parts();
  const iron = 0x263341,
    trim = 0x526170,
    rubber = 0x0b1420;
  // Sloped windshield, inner gaskets, bolts and wipers.
  for (const sign of [-1, 1]) {
    // Set the mullions between bearings to neighbouring cell centres.
    const x = 0.534 * sign;
    metal.box(iron, x, 9.97, -4.32, 0.032, 2.85, 0.022);
    for (const edge of [-1, 1]) {
      metal.box(rubber, x + 0.017 * edge, 9.97, -4.318, 0.005, 2.85, 0.024);
      metal.box(trim, x + 0.012 * edge, 9.97, -4.307, 0.002, 2.85, 0.003);
    }
    for (let k = 0; k < 15; k++) {
      const y = 8.68 + k * 0.127;
      metal.rod(trim, [x, y, -4.309], [x, y, -4.302], 0.004, 6);
    }
    metal.box(iron, sign * 4.57, 9.985, -4.18, 0.17, 3.2, 0.18);
    metal.box(iron, sign * 4.58, 9.94, -1.43, 0.21, 3.35, 0.2);
    metal.box(iron, sign * 4.58, 10, 1.72, 0.21, 3.3, 0.21);
    metal.box(iron, sign * 4.64, 6.945, 0.225, 0.3, 3.29, 9.2);
    metal.box(trim, sign * 4.59, 8.553, 0.2, 0.35, 0.063, 9.1);
    metal.box(iron, sign * 4.36, 11.48, 0.2, 0.76, 0.41, 9.1);
    metal.box(rubber, sign * 4.19, 8.46, 0, 0.69, 0.12, 7.96);
    metal.box(iron, sign * 4.13, 8.26, 0, 0.61, 0.33, 8.3);
    for (let k = 0; k < 10; k++) {
      metal.box(rubber, sign * 3.861, 8.27, k * 0.7 - 3.3, 0.1, 0.27, 0.68);
      bulbs.box(k % 3 === 0 ? 0xff9a44 : 0x6acdd4, sign * 3.807, 8.29, k * 0.7 - 3.46, 0.018, 0.024, 0.15);
    }
    metal.rod(rubber, [sign * 3.86, 8.613, -4.118], [sign * 3.18, 8.86, -4.13], 0.016);
    metal.rod(rubber, [sign * 3.91, 8.636, -4.118], [sign * 3.2, 8.83, -4.13], 0.013);
    metal.rod(rubber, [sign * 2.77, 8.79, -4.132], [sign * 3.69, 8.914, -4.132], 0.018);
    for (const x of [1.27, 3.73]) {
      metal.box(iron, sign * x, 11.21, -3.88, 2.38, 0.51, 0.48);
      for (let j = 0; j < 8; j++) {
        metal.box(rubber, sign * x - 0.96 + j * 0.28, 11.18, -3.628, 0.24, 0.32, 0.054);
        bulbs.box(
          j % 4 === 2 ? 0xffaa58 : 0x59d2d4,
          sign * x - 0.92 + j * 0.28,
          11.225,
          -3.596,
          0.083,
          0.028,
          0.027
        );
      }
    }
  }
  metal.box(iron, 0, 11.21, -3.88, 0.21, 0.51, 0.48);
  metal.box(iron, 0, 11.74, 0, 9.4, 0.5, 9.4);
  for (let k = 0; k < 8; k++) metal.box(rubber, 0, 11.46, 1.1 * k - 3.7, 9.4, 0.096, 0.2);
  metal.box(iron, 0, 6.98, -4.36, 9.4, 3.29, 0.35);
  metal.box(iron, 0, 8.59, -4.135, 9.35, 0.116, 0.49);
  metal.box(trim, 0, 8.653, -4.178, 9.25, 0.022, 0.36);
  metal.box(rubber, 0, 8.527, -3.91, 9.3, 0.064, 0.049);
  metal.box(rubber, 0, 8.365, -3.91, 9.3, 0.256, 0.18);
  // The sloping screens sit just proud of the coaming. The lower console
  // recedes beneath the chart and stays below the direct line of sight.
  metal.box(iron, 0, 8.1, -3.47, 9.24, 1.08, 0.14, -0.907);
  metal.box(trim, 0, 7.933, -2.946, 9.3, 0.042, 0.07);
  metal.box(rubber, 0, 7.59, -2.3, 9.23, 1.83, 0.15, -1.199);
  metal.box(iron, 0, 7.12, -1.47, 9.25, 0.37, 0.16);
  metal.box(rubber, 0, 6.51, -1.65, 9.25, 1.31, 0.12);
  metal.box(iron, 0, 7.414, 0, 9.25, 0.22, 8.93);
  metal.box(iron, 0, 8.47, 4.6, 9.55, 6.18, 0.3);
  for (let j = 0; j < 30; j++) {
    const x = j * 0.305 - 4.44;
    metal.box(iron, x, 8.372, -3.67, 0.287, 0.21, 0.043);
    for (let k = 0; k < 4; k++) {
      metal.box(rubber, x - 0.09 + k * 0.06, 8.403, -3.63, 0.049, 0.052, 0.061);
      if ((j * 3 + k) % 7 < 2)
        bulbs.box(j % 3 === 0 ? 0x70e6e3 : 0xffb665, x - 0.09 + k * 0.06, 8.403, -3.594, 0.034, 0.013, 0.007);
    }
    metal.box(rubber, x, 8.306, -3.642, 0.193, 0.021, 0.028);
  }
  for (let j = 0; j < 5; j++) {
    const x = 1.76 * (j - 2);
    const display = textures[[0, 1, 2, 1, 0][j]];
    addDisplay(plane(display, 1.74, 0.909, x, 8.218, -3.351, -0.907), 0.265);
    const lower = plane(textures[j % 2 === 0 ? 1 : 0], 1.74, 1.065, x, 7.708, -2.264, -1.199);
    addDisplay(lower, 0.112);
    for (const edge of [-1, 1]) {
      metal.box(trim, x + edge * 0.867, 7.757, -2.239, 0.018, 1.58, 0.022, -1.199);
      for (let k = 0; k < 12; k++) {
        const xpos = x - 0.79 + 0.142 * k;
        metal.box(iron, xpos, 7.755 + edge * 0.234, -2.235 - edge * 0.61, 0.12, 0.13, 0.044, -1.199);
        metal.box(rubber, xpos, 7.785 + edge * 0.234, -2.223 - edge * 0.61, 0.094, 0.098, 0.039, -1.199);
        if (k % 5 !== 2)
          bulbs.box(
            k % 4 < 2 ? 0x266377 : 0xaa6736,
            xpos,
            7.804 + edge * 0.234,
            -2.216 - edge * 0.61,
            0.061,
            0.013,
            0.018,
            -1.199
          );
      }
    }
    if (j === 2) continue;
    const aft = plane(display, 1.69, 0.896, x, 9.48, 4.234);
    aft.rotation.y = Math.PI;
    scene.add(aft);
    metal.box(trim, x, 9.48, 4.35, 1.74, 0.96, 0.214);
    metal.box(iron, x, 10.71, 4.35, 1.74, 1.03, 0.51);
    for (let k = 0; k < 7; k++) {
      metal.box(rubber, x - 0.69 + 0.23 * k, 10.65, 4.046, 0.182, 0.59, 0.117);
      bulbs.box(k % 3 === 0 ? 0xeca257 : 0x4798a3, x - 0.69 + 0.23 * k, 10.81, 3.98, 0.084, 0.031, 0.014);
    }
  }
  aftStations(scene, metal, bulbs);
  // Bake ambient and edge lighting on the fixed cabin. This keeps the large
  // metal surfaces inexpensive to render, particularly on tile-based GPUs.
  const panels = metal.finish();
  const { color, normal, position } = panels.attributes;
  for (let i = 0; i < color.count; i++) {
    const y = normal.getY(i),
      x = normal.getX(i),
      z = normal.getZ(i);
    const interior =
      0.18 +
      0.25 * Math.max(x, 0) +
      0.25 * Math.max(y, 0) +
      0.08 * Math.max(z, 0) +
      (position.getZ(i) > 0 ? 0.11 : 0);
    const sky = position.getY(i) > 8.52 && position.getZ(i) < -3.8;
    const glint = sky ? Math.max(0, -x * Math.sign(position.getX(i))) ** 4 * 0.55 : 0;
    color.setXYZ(
      i,
      color.getX(i) * interior + glint * 0.105,
      color.getY(i) * interior + glint * 0.044,
      color.getZ(i) * interior + glint * 0.015
    );
  }
  const body = new T.Mesh(
    panels,
    weatherSteel(
      new T.MeshPhongMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        shininess: 21,
        specular: 0x202327,
        emissive: 0x06090b,
      }),
      4.7,
      0.75
    )
  );
  scene.add(body);
  scene.add(new T.Mesh(bulbs.finish(), new T.MeshBasicMaterial({ vertexColors: true })));
  return displays;
}

function wakeTexture() {
  return canvasTexture(512, 64, (c) => {
    const rand = seedRandom(834);
    for (let i = 0; i < 2300; i++) {
      const x = rand() * 512,
        h = 3 + Math.abs(x - 300) * 0.083;
      c.fillStyle = 'rgba(252,219,177,' + rand() * 0.45 + ')';
      c.fillRect(x, 32 + (rand() - 0.5) * h, rand() * 12, 0.8);
    }
  });
}
function runningLights() {
  return canvasTexture(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fffceb');
    g.addColorStop(0.13, '#ffdb9a');
    g.addColorStop(0.27, '#ff8f2b94');
    g.addColorStop(1, '#fe721100');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
}

const rad = T.MathUtils.degToRad;
export class Bridge {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(55, 1, 0.08, 7000);
  yaw = 0;
  pitch = 0;
  zoom = 1;
  overview = false;
  panorama = 0;
  constructor(ships, noise, cracks) {
    const scene = this.scene;
    this.backdrop = horizon(noise);
    scene.add(this.backdrop);
    scene.fog = new T.FogExp2(0xffae87, 0.00138);
    scene.add(new T.HemisphereLight(0xc4ddf3, 0x61584d, 1.38));
    const sun = new T.DirectionalLight(0xffbb79, 2.75);
    sun.position.set(-1.64, 1.29, -10);
    scene.add(sun);
    this.sun = sun;
    this.fill = new T.DirectionalLight(0xb3d3e4, 0.64);
    this.fill.position.set(-2, 4, 3);
    scene.add(this.fill);
    this.fogSunset = new T.Color(0xf1b685);
    this.fogNight = new T.Color(0x233649);
    this.evening = sun.color.clone();
    this.moon = new T.Color(0x90b7e5);
    const interior = (this.interior = new T.Group());
    // Local cabin coordinates map to an 8 x 6 metre room. The window
    // sill is at 21.2 m, 90 cm forward of the eye.
    interior.scale.set(8 / 9.24, 0.8, 6 / 8.93);
    interior.position.set(0, 21.2 - 8.65 * 0.8, 26.5 + 4.32 * interior.scale.z);
    this.displays = cabin(interior);
    this.wheel = helm(interior, this.displays);
    this.stations = new Stations(interior);
    this.glass = windscreen(this.backdrop.material.uniforms, this.displays[2].screen.material.map, cracks);
    interior.add(this.glass);
    this.deck = foredeck();
    scene.add(this.deck, interior);
    const foam = new T.MeshBasicMaterial({
      map: wakeTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.73,
    });
    const light = new T.SpriteMaterial({
      map: runningLights(),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    this.fleet = ships.map((geo, i) => {
      const ship = fleetModel(geo, true),
        group = new T.Group();
      const wash = new T.Mesh(new T.PlaneGeometry(15, 1.27), foam);
      wash.rotation.x = -Math.PI / 2;
      wash.position.set(-1.43, 0.014, 0);
      group.add(ship, wash);
      group.userData.fires = Array.from({ length: SHIPS[i].length }, (_, j) => {
        const flame = deckFire(this.backdrop.material.uniforms, i * 5 + j + 1);
        flame.position.set(((j + 0.5) / SHIPS[i].length - 0.5) * 9.35, i === 3 ? 0.34 : 0.67, 0.71);
        group.add(flame);
        return flame;
      });
      for (const x of [-3.6, -2.84, 0.9, 1.32, 3.71]) {
        const lamp = new T.Sprite(light);
        lamp.position.set(
          x,
          x > 0 && x < 2 ? (i === 0 ? 1.23 : i === 3 ? 0.91 : 1.55) : 0.51,
          i === 3 ? 0.48 : 0.706
        );
        lamp.scale.setScalar(0.195);
        group.add(lamp);
      }
      const dims = station(i, { x: 0, y: 0, vertical: false });
      geo.computeBoundingBox();
      const extent = geo.boundingBox.getSize(new T.Vector3());
      const middle = geo.boundingBox.getCenter(new T.Vector3());
      group.scale.set(dims.length / extent.x, dims.height / geo.boundingBox.max.y, dims.width / extent.z);
      ship.position.set(-middle.x, 0, -middle.z);
      group.userData.fires.forEach((f, j) => {
        f.position.x = ((j - (SHIPS[i].length - 1) / 2) * 10) / group.scale.x;
        f.position.z = 0;
      });
      group.visible = false;
      scene.add(group);
      return group;
    });
    this.birds = new T.Group();
    for (let i = 0; i < 7; i++) {
      const points = [-1, 0, 0, -0.43, 0.17, 0, 0, -0.11, 0, 0.42, 0.22, 0, 1, 0.093, 0];
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
      const bird = new T.Line(
        geometry,
        new T.LineBasicMaterial({ color: 0x442d2f, transparent: true, opacity: 0.76 })
      );
      bird.position.set(2.36 * i, 22 + Math.sin(i * 1.245) * 1.38, -114 + i * 4);
      bird.scale.setScalar(0.41 + Math.sin(i * 7) * 0.19);
      this.birds.add(bird);
    }
    scene.add(this.birds);
  }
  update(fleet, home, away) {
    this.stations.update(fleet, home, away);
    this.fleet.forEach((m, i) => {
      const p = fleet[i],
        pose = station(i, p);
      const u = this.backdrop.material.uniforms;
      const reflection = u.escorts.value[i];
      const hot = u.hotDeck.value[i];
      m.visible = !!pose && !home?.wrecks[i];
      reflection.set(0, 0, 0, 0);
      hot.set(0, 0);
      if (!m.visible) return;
      m.position.set(pose.x, 0, pose.z);
      m.rotation.set(0, pose.yaw, 0, 'YXZ');
      const squares = cells(i, p);
      let count = 0,
        center = 0;
      m.userData.fires.forEach((fire, j) => {
        const cell = squares[p.vertical ? squares.length - 1 - j : j];
        fire.visible = home?.marks[key(cell)] === HIT;
        if (fire.visible) {
          count++;
          center += fire.position.x;
        }
      });
      hot.set(center / (10 * Math.max(1, count)), count);
      reflection.set(pose.x, pose.z, pose.length, (p.vertical ? -1 : 1) * pose.width);
    });
  }
  reset() {
    this.yaw = 0;
    this.pitch = 0;
    this.zoom = 1;
    this.overview = false;
  }
  toggleOverview() {
    const enable = !this.overview;
    this.reset();
    this.overview = enable;
  }
  turn(dx, dy) {
    this.overview = false;
    this.yaw = T.MathUtils.clamp(this.yaw + dx, -rad(70), rad(70));
    this.pitch = T.MathUtils.clamp(this.pitch + dy, -rad(27), rad(28));
  }
  look(dx, dy) {
    const factor = rad(this.camera.fov) / this.height;
    this.turn(dx * factor, dy * factor);
  }
  magnify(scale) {
    this.overview = false;
    this.zoom = T.MathUtils.clamp(this.zoom * scale, 1, 2.5);
  }
  resize(width, height, horizonY) {
    this.height = height;
    this.camera.aspect = width / height;
    this.horizonY = horizonY;
  }
  render(renderer, t, v) {
    const cam = this.camera;
    const sky = this.backdrop.material.uniforms;
    const night = sky.night.value,
      bolt = sky.lightning.value,
      storm = sky.storm.value;
    this.sun.color.copy(this.evening).lerp(this.moon, night);
    this.fill.intensity = 0.72 - 0.41 * night;
    this.sun.intensity = 2.75 - 1.84 * night + bolt * 4.3;
    this.scene.fog.color
      .copy(this.fogSunset)
      .lerp(this.fogNight, night)
      .addScalar(0.18 * bolt);
    this.scene.fog.density = 0.0014 + storm * 0.00174 - sky.dawn.value * 0.00113;
    this.birds.visible = night < 0.44;
    this.stations.render(t, this.damage || 0, this.shake || 0, this.dimming || 0);
    this.wheel.rotation.z = Math.sin(t * 0.48) * 0.038;
    this.glass.update(this.damage || 0, this.dimming || 0);
    this.displays.forEach(({ screen, dim }, i) => {
      const failed = (i * 7 + 3) % 10 < Math.floor((this.damage || 0) * 0.51);
      screen.material.color.setScalar(failed ? 0.006 : (dim + (1 - dim) * v) * (1 - (this.dimming || 0) * 0.88));
    });
    const dt = Math.min(0.1, (performance.now() - (this.previousTime ?? 0)) / 1000);
    this.previousTime = performance.now();
    const goal = Number(this.overview);
    this.panorama += T.MathUtils.clamp(goal - this.panorama, -dt * 3.8, dt * 3.8);
    const panorama = T.MathUtils.smoothstep(this.panorama, 0, 1);
    const fit = Math.max(0.49, 1.235 / cam.aspect);
    const standard = Math.tan(rad(55 / 2));
    const field = T.MathUtils.lerp(
      Math.max(standard, Math.min(0.9, 0.426 / cam.aspect)),
      T.MathUtils.lerp(standard / this.zoom, fit, panorama),
      v
    );
    const offset = Math.atan((0.5 - this.horizonY - 0.022) * field * 2);
    cam.position.set(HELM.x, HELM.y - 0.15 * (1 - v), HELM.z + 1.26 * (1 - v));
    cam.rotation.set(
      -offset * (1 - v) + v * (-rad(8) - rad(9) * panorama + this.pitch + Math.sin(t * 0.62) * 0.0024),
      this.yaw * v,
      Math.sin(t * 0.466) * 0.003 * v,
      'YXZ'
    );
    cam.rotateZ((this.shake || 0) * 0.028);
    cam.rotateX((this.shake || 0) * 0.021);
    cam.fov = (2 * Math.atan(field) * 180) / Math.PI;
    cam.updateProjectionMatrix();
    // Shift the lens down to include the coaming and the nearest water.
    // The viewing angle and the measured eye point remain unchanged.
    cam.projectionMatrix.elements[9] = (-0.343 * v * (1 - panorama)) / this.zoom;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    this.backdrop.material.uniforms.time.value = t;
    this.fleet.forEach((mesh, i) => {
      mesh.position.y = (0.064 + 0.185 * storm) * Math.sin(t * 0.91 + 2 * i) - 0.165;
      mesh.rotation.x = (0.012 + storm * 0.015) * Math.sin(t * 1.07 + 1.73 * i);
      mesh.rotation.z = (0.005 + 0.012 * storm) * Math.sin(t * 0.74 + 2 * i);
    });
    this.birds.position.x = 6 + Math.sin(t * 0.043) * 42;
    for (const [i, bird] of this.birds.children.entries()) {
      bird.rotation.z = 0.28 * Math.sin(t * 0.88 + i);
      bird.scale.y = 0.48 * Math.cos(t * 2.57 + i * 1.44);
    }
    renderer.render(this.scene, cam);
  }
}
