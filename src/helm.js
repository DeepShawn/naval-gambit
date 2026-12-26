import T from './three.js';
import { Parts, canvasTexture } from './geometry.js';
import { weatherSteel } from './steel.js';

// Illuminated compass card and engine order repeater. Tick marks, type,
// reflections and incandescent falloff are baked once at startup.
const turn = 2 * Math.PI;
function dial(compass) {
  return canvasTexture(512, 512, (c) => {
    c.translate(256, 256);
    const bg = c.createRadialGradient(-84, -135, 0, 0, 0, 254);
    bg.addColorStop(0, '#3f4e4e');
    bg.addColorStop(0.7, '#11222a');
    bg.addColorStop(0.91, '#19262a');
    bg.addColorStop(1, '#060d10');
    c.fillStyle = bg;
    c.fillRect(-256, -256, 512, 512);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const line = (x, y, u, v, width, color) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.stroke();
    };
    const brass = '#ffdf9d';
    for (const r of [126, 134, 234, 246]) {
      c.beginPath();
      c.arc(0, 0, r, 0, turn);
      c.lineWidth = r === 234 ? 4 : 2;
      c.strokeStyle = r === 234 ? '#ebb565' : '#ac844c';
      c.stroke();
    }
    for (let i = 0; i < 120; i++) {
      c.save();
      c.rotate((turn * i) / 120);
      const mark = compass || i <= 45 || i >= 75;
      if (mark) {
        const color = compass && i === 0 ? '#ff834b' : brass;
        line(0, -228, 0, i % 5 ? -215 : -197, i % 5 ? 2 : 5, color);
        if (i % 10 === 0) {
          c.fillStyle = color;
          c.font = 'bold 32px monospace';
          c.fillText(compass ? (['N', 'E', 'S', 'W'][i / 30] ?? i * 3) : i < 70 ? i : i - 120, 0, -169);
        }
      }
      c.restore();
    }
    c.fillStyle = brass;
    c.font = 'bold 21px monospace';
    c.fillText(compass ? 'MAGNETIC' : 'KNOTS', 0, 70);
    if (compass) {
      for (let i = 0; i < 8; i++) {
        c.save();
        c.rotate((i * turn) / 8);
        const y = i % 2 ? -76 : -118;
        for (const side of [-1, 1]) {
          c.fillStyle = side > 0 ? '#846242' : i === 0 ? '#ff7241' : brass;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(side * 16, -23);
          c.lineTo(0, y);
          c.fill();
        }
        c.restore();
      }
    } else {
      line(0, 35, 0, -209, 8, '#ff704b');
      c.fillStyle = brass;
      c.beginPath();
      c.arc(0, 0, 15, 0, turn);
      c.fill();
    }
    const glass = c.createLinearGradient(0, -235, 0, -67);
    glass.addColorStop(0, '#ffc37a53');
    glass.addColorStop(1, '#fba85d00');
    c.fillStyle = glass;
    c.fillRect(-256, -244, 512, 244);
  });
}
const steel = 0x33414a,
  edge = 0x728283,
  gasket = 0x0b141c,
  brass = 0xba8952;
function casting(parts) {
  return new T.Mesh(
    parts.finish(),
    weatherSteel(
      new T.MeshPhongMaterial({
        vertexColors: true,
        shininess: 34,
        specular: 0x84583a,
      }),
      28,
      0.66
    )
  );
}

export function helm(room, displays) {
  // Model in metres measured from the front sill, independent of cabin mesh units.
  const controls = new T.Group();
  controls.position.set(0, 8.65, -4.32);
  controls.scale.set(1, 1, 1).divide(room.scale);
  room.add(controls);
  const panel = new Parts(),
    wheel = new Parts();
  const tilt = -0.5,
    pivot = new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2 + tilt, 0, 0));
  for (const side of [-1, 1]) {
    const x = side * 0.456;
    const point = (dy, dz) => [
      0.116 + dy * Math.cos(tilt) - dz * Math.sin(tilt),
      0.104 + dy * Math.sin(tilt) + dz * Math.cos(tilt),
    ];
    panel.box(steel, x, ...point(0, -0.028), 0.352, 0.318, 0.058, tilt);
    panel.box(gasket, x, ...point(0, 0.002), 0.341, 0.308, 0.004, tilt);
    panel.box(steel, x, ...point(0, 0.005), 0.334, 0.301, 0.004, tilt);
    for (const offset of [-1, 1])
      for (const end of [-1, 1]) {
        const pin = x + offset * 0.148;
        panel.cylinder(edge, pin, ...point(end * 0.13, 0.01), 0.007, 0.008, 8, 1, pivot);
        panel.box(gasket, pin, ...point(end * 0.13, 0.014), 0.009, 0.0015, 0.001, tilt);
      }
    for (const [r, depth, color] of [
      [0.145, 0.012, gasket],
      [0.138, 0.02, brass],
      [0.135, 0.025, edge],
      [0.129, 0.028, gasket],
      [0.116, 0.031, brass],
    ]) {
      panel.cylinder(color, x, ...point(0, depth), r, 0.008, 48, 1, pivot);
    }
    const face = new T.Mesh(new T.CircleGeometry(0.112, 48), new T.MeshBasicMaterial({ map: dial(side < 0) }));
    face.rotation.x = tilt;
    face.position.set(x, ...point(0, 0.036));
    controls.add(face);
    displays.push({ screen: face, dim: 0.37 });
    panel.box(steel, side * 0.88, 0.063, 0.128, 0.466, 0.244, 0.064, tilt);
    for (let j = 0; j < 12; j++)
      panel.box(gasket, side * (0.685 + j * 0.014), 0.098, 0.149, 0.006, 0.113, 0.012, tilt);
  }
  controls.add(casting(panel));
  const rim = (a, r, z = 0) => [Math.sin(a) * r, Math.cos(a) * r, z];
  for (let i = 0; i < 48; i++) {
    const a = (i * turn) / 48,
      b = ((i + 1) * turn) / 48;
    wheel.rod(0x503729, rim(a, 0.223), rim(b, 0.223), 0.016, 8);
    wheel.rod(brass, rim(a, 0.22, 0.014), rim(b, 0.22, 0.014), 0.002);
    if (i % 6) continue;
    wheel.rod(steel, rim(a, 0), rim(a, 0.239), 0.012, 8);
    wheel.rod(brass, rim(a, 0.2), rim(a, 0.23), 0.019, 8);
    wheel.rod(0x593e30, rim(a, 0.23), rim(a, 0.296), 0.014, 10);
    wheel.rod(brass, rim(a, 0.296), rim(a, 0.305), 0.016, 10);
  }
  wheel.rod(steel, [0, 0, -0.14], [0, 0, 0.013], 0.052, 24);
  wheel.rod(brass, [0, 0, 0.013], [0, 0, 0.028], 0.046, 24);
  const spindle = casting(wheel);
  spindle.position.set(0, -0.047, 0.198);
  controls.add(spindle);
  return spindle;
}
