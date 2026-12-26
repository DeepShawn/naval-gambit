import T from './three.js';
import { canvasTexture, Parts } from './geometry.js';
import { weatherSteel } from './steel.js';
import { SHIPS } from './rules.mjs';

const caseColor = 0x414c52,
  rubber = 0x121d22,
  trim = 0x916a3f;
function label(c, text, x, y, size = 24, color = '#d3d7c5') {
  c.font = 'bold ' + size + 'px sans-serif';
  c.fillStyle = color;
  c.textAlign = 'center';
  c.fillText(text, x, y);
}
function indicator(c, x, y, on, amber = false) {
  const hue = amber ? '#ffb451' : '#6ae2d3';
  c.save();
  for (const [r, color] of [
    [27, '#6a7876'],
    [25, '#090f12'],
    [18, on ? hue : '#253238'],
    [13, on ? '#fff8cb' : '#172428'],
  ]) {
    c.shadowBlur = on && r === 18 ? 42 : 0;
    c.shadowColor = hue;
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fill();
  }
  c.restore();
}
function fleetPanel(c, mask) {
  c.fillStyle = '#172429';
  c.fillRect(0, 0, 768, 384);
  label(c, '舰 队 状 态', 384, 60, 32);
  c.fillStyle = '#8e926f';
  c.fillRect(39, 82, 690, 2);
  label(c, '我方', 89, 244);
  label(c, '敌方', 89, 340);
  SHIPS.forEach(({ name }, i) => {
    const x = 205 + i * 117;
    label(c, name, x, 157);
    for (let j = 0; j < 2; j++) indicator(c, x, 235 + j * 95, mask & (1 << (i + 5 * j)), j === 1);
  });
}
function radioPanel(c, active) {
  c.fillStyle = '#182024';
  c.fillRect(0, 0, 768, 384);
  label(c, '舰 队 无 线 电', 380, 56, 29);
  c.fillStyle = '#080f13';
  c.fillRect(36, 86, 696, 139);
  c.fillStyle = '#60462b';
  c.fillRect(49, 97, 670, 116);
  c.fillStyle = '#ffe7ba';
  for (let i = 0; i <= 60; i++) {
    const x = 69 + i * 10.5;
    c.fillRect(x, 110, i % 5 === 0 ? 4 : 2, i % 5 === 0 ? 45 : 25);
    if (i % 10 === 0) label(c, String(120 + i), x, 194, 23, '#ffe7ba');
  }
  c.fillStyle = '#ff7b45';
  c.fillRect(465, 98, 5, 115);
  for (let x = 260; x < 508; x += 10) {
    c.fillStyle = '#040f16';
    c.fillRect(x, 255, 5, 96);
  }
  indicator(c, 198, 300, active, true);
  indicator(c, 570, 300, true);
  label(c, '接收', 198, 360, 21);
  label(c, '电源', 570, 360, 21);
}
function enclosure(parent, side) {
  const unit = new T.Group();
  unit.position.set(side * 3.84, 9.044, -2.91);
  unit.rotation.y = (-side * Math.PI) / 2;
  parent.add(unit);
  const box = new Parts();
  box.box(caseColor, 0, 0, -0.147, 1.67, 0.746, 0.33);
  box.box(rubber, 0, 0, 0.022, 1.596, 0.694, 0.019);
  box.box(trim, 0, 0, 0.034, 1.55, 0.665, 0.014);
  for (const u of [-1, 1]) {
    for (const v of [-1, 1]) box.rod(trim, [u * 0.798, v * 0.337, 0.022], [u * 0.798, v * 0.337, 0.049], 0.017);
    if (side > 0) {
      box.rod(rubber, [u * 0.585, -0.18, 0.04], [u * 0.585, -0.18, 0.108], 0.085, 16);
      box.rod(caseColor, [u * 0.585, -0.18, 0.108], [u * 0.585, -0.18, 0.135], 0.074, 16);
      box.box(0xede9d5, u * 0.585, -0.13, 0.136, 0.008, 0.038, 0.003);
    }
  }
  const mount = new T.Mesh(box.finish(), weatherSteel(new T.MeshPhongMaterial({ vertexColors: true }), 6));
  const display = new T.Mesh(
    new T.PlaneGeometry(1.517, 0.642),
    new T.MeshBasicMaterial({
      map: canvasTexture(768, 384, side > 0 ? (c) => radioPanel(c, false) : (c) => fleetPanel(c, 0)),
    })
  );
  display.position.z = 0.044;
  unit.add(mount, display);
  return display;
}
function refresh(display, draw, value) {
  if (display.userData.value === value) return;
  display.userData.value = value;
  const tex = display.material.map;
  draw(tex.image.getContext('2d'), value);
  tex.needsUpdate = true;
}
function lantern(room, x) {
  const hinge = new T.Group(),
    frame = new Parts();
  hinge.position.set(x, 11.45, -2.73);
  room.add(hinge);
  frame.cylinder(rubber, 0, -0.18, 0, 0.022, 0.36);
  frame.cylinder(caseColor, 0, -0.377, 0, 0.18, 0.125, 20, 0.39);
  frame.cylinder(trim, 0, -0.458, 0, 0.18, 0.04, 20);
  frame.cylinder(rubber, 0, -0.612, 0, 0.106, 0.021, 16);
  for (let j = 0; j < 6; j++) {
    const a = (Math.PI * j) / 3;
    frame.cylinder(trim, 0.095 * Math.cos(a), -0.533, 0.095 * Math.sin(a), 0.007, 0.155, 5);
  }
  const bulb = new T.Mesh(
    new T.CylinderGeometry(0.089, 0.089, 0.158, 16),
    new T.MeshBasicMaterial({ color: 0xffd68c })
  );
  bulb.position.y = -0.537;
  hinge.add(new T.Mesh(frame.finish(), new T.MeshPhongMaterial({ vertexColors: true })), bulb);
  return { hinge, bulb };
}

// The lamp mask uses only friendly placements and publicly announced
// sinkings. It never depends on hidden positions or partial hits.
export class Stations {
  constructor(room) {
    this.status = enclosure(room, -1);
    this.radio = enclosure(room, 1);
    this.lights = [lantern(room, -3.05), lantern(room, 3.05)];
    this.receivingUntil = 0;
    this.radio.userData.value = false;
  }
  update(fleet, home, away) {
    let mask = 0;
    for (const [i, p] of fleet.entries()) {
      if (p && !home?.wrecks[i]) mask |= 1 << i;
      if (away && !away.wrecks[i]) mask |= 1 << (5 + i);
    }
    refresh(this.status, fleetPanel, mask);
    if (!home) this.receivingUntil = 0;
  }
  receive() {
    this.receivingUntil = performance.now() + 1500;
  }
  render(time, damage, shake, dimming) {
    refresh(this.radio, radioPanel, performance.now() < this.receivingUntil);
    this.lights.forEach(({ hinge, bulb }, i) => {
      hinge.rotation.x = Math.sin(time * 0.85 + i) * 0.014 + shake * 0.18;
      hinge.rotation.z = Math.cos(time * 0.6 + i) * 0.017;
      bulb.material.color.setHex(0xffd68c).multiplyScalar(damage >= 8 + i * 4 ? 0.008 : 1 - dimming * 0.85);
    });
  }
}
