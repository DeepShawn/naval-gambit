import T from './three.js';
import { ShellCamera } from './shell.js';
import { Damage } from './damage.js';
import { CameraFade } from './transition.js';
import { FrameBudget } from './performance.mjs';
import { preferences, bindSettings } from './settings.js';
import { Weather } from './weather.js';
import { Radio } from './audio.js';
import { Combat } from './combat.js';
import { SHIPS, initialFleet, randomFleet, valid, extent, rotated, conflict } from './rules.mjs';
import { buildShips } from './ships.js';
import { noiseMap } from './geometry.js';
import { Bridge } from './bridge.js';
import { Chart } from './chart.js';
import { profiles } from './profiles.js';
import { bindInput, bindGyro } from './input.js';

const el = (id) => document.getElementById(id);
const state = {
  fleet: initialFleet(),
  selected: 0,
  preview: null,
  locked: false,
  enemy: false,
  view: 'table',
  moving: false,
  busy: false,
  target: null,
  armed: false,
};
const canvas = el('ocean'),
  game = el('game'),
  desk = el('desk'),
  roster = el('roster');
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
});
renderer.autoClear = false;
const ships = buildShips(),
  noise = noiseMap();
const bridge = new Bridge(ships, noise, el('glass')),
  chart = new Chart(ships, noise, el('chart'));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const flight = new ShellCamera(ships, noise),
  damage = new Damage();
const budget = new FrameBudget(),
  fade = new CameraFade();
let flying = null;
const settings = preferences(reduced.matches);
const audio = new Radio(settings),
  weather = new Weather(settings, audio);
const miniatures = profiles(renderer, ships);
const buttons = SHIPS.map(({ name, length }, i) => {
  const b = document.createElement('button');
  b.className = 'ship';
  b.dataset.index = i;
  b.innerHTML =
    '<span class="ship-name">' +
    name +
    '<small></small></span><span class="ship-length">' +
    '<i></i>'.repeat(length) +
    '</span>';
  b.prepend(miniatures[i]);
  b.onclick = (e) => {
    if (e.detail === 0 && !state.locked && !state.enemy) {
      state.selected = i;
      paint();
    }
  };
  roster.append(b);
  return b;
});
let noteTimer;
function notify(message, error = false) {
  const notice = el('notice');
  clearTimeout(noteTimer);
  notice.hidden = false;
  notice.textContent = message;
  notice.classList.toggle('error', error);
  noteTimer = setTimeout(() => {
    notice.hidden = true;
  }, 1800);
}
function pressed(id, v) {
  el(id).setAttribute('aria-pressed', String(v));
}
const deployHints = el('hints').innerHTML;
const combatHints =
  '<span><i></i>落空</span><b></b><span><i class="hitDot"></i>命中</span><b></b><span><i class="wreck"></i>沉没</span>';
function paint() {
  const { fleet, selected: i, enemy, locked, preview } = state;
  game.toggleAttribute('data-enemy', enemy);
  game.toggleAttribute('data-combat', locked);
  game.toggleAttribute('data-dragging', !!preview);
  el('clearance').textContent = preview?.error || '斜纹区禁放，斜角也需空一格';
  el('clearance').classList.toggle('unsafe', !!preview?.error);
  el('deployment').hidden = locked;
  el('battery').hidden = !locked;
  for (const id of ['home', 'away', 'table', 'bridge', 'restart', 'guide', 'settings', 'fit'])
    el(id).disabled = state.busy;
  if (el('hints').dataset.mode !== String(locked)) {
    el('hints').innerHTML = locked ? combatHints : deployHints;
    el('hints').dataset.mode = String(locked);
  }
  game.toggleAttribute('data-locked', locked);
  pressed('home', !enemy);
  pressed('away', enemy);
  el('coords').textContent = enemy
    ? '未知'
    : preview?.error === '超出海域'
      ? '—'
      : extent(i, preview?.pose || fleet[i]);
  el('coords').style.color = preview?.error ? '#ffb18e' : '';
  el('modeName').textContent = combat.duo ? combat.player() + '布阵' : '舰队部署';
  for (let k = 0; k < buttons.length; k++) {
    const b = buttons[k],
      s = SHIPS[k];
    b.setAttribute('aria-pressed', String(!locked && !enemy && k === i));
    b.disabled = enemy || locked;
    b.querySelector('small').textContent = extent(
      k,
      k === i && preview && !preview.error ? preview.pose : fleet[k]
    ).replaceAll(' ', '');
    b.title = s.name + ' · ' + s.length + ' 格 · ' + extent(k, fleet[k]);
    b.setAttribute('aria-label', b.title);
  }
  el('confirm').querySelector('span').textContent = enemy
    ? '返回我方海域'
    : combat.duo
      ? combat.player() + '就绪'
      : '确认部署';
  el('hints').style.visibility = enemy && !locked ? 'hidden' : '';
  el('station').querySelector('span').textContent = locked ? '部署完成 · 5 艘就位' : '拖动环顾舰桥';
  el('back').querySelector('span').textContent = locked ? '调整布阵' : '继续布阵';
  if (locked) combat.render();
  chart.update(state);
  damage.update(state.home);
  bridge.update(fleet, state.home);
}
function move(i, pose) {
  const message = conflict(state.fleet, i, pose, true);
  if (message) notify(message + '，已保留原位', true);
  else state.fleet[i] = pose;
  paint();
}
function rotate() {
  const pose = rotated(state.fleet, state.selected);
  if (pose) move(state.selected, pose);
  else notify('旋转后需与其他舰船相隔一格', true);
}
const gyro = bindGyro(el('gyro'), bridge, notify);
const cancelGesture = bindInput({
  canvas,
  roster,
  chart,
  bridge,
  state,
  paint,
  notify,
  rotate,
  move,
  lock: (cell) => combat.lock(cell),
  fitButton: el('fit'),
});

const combat = new Combat(state, {
  paint,
  settings,
  damage,
  weather,
  audio,
  notify,
  resetZoom,
  cancel: cancelGesture,
  restart,
  setView,
});
function restart() {
  cancelGesture();
  fade.clear();
  flying = null;
  combat.reset();
  weather.clear();
  audio.stopSpeech();
  audio.ambience(0, false);
  state.fleet = initialFleet();
  state.selected = 0;
  setSea(false);
  setView('table');
}
let viewAmount = 0,
  transition;
function setView(view) {
  if (state.view === view) return;
  cancelGesture();
  const table = view === 'table';
  if (table) {
    gyro.stop();
    // Return by the shortest angle even after several full turns on the bridge.
    bridge.yaw = Math.atan2(Math.sin(bridge.yaw), Math.cos(bridge.yaw));
  } else if (!transition) bridge.reset();
  pressed('table', table);
  pressed('bridge', !table);
  state.armed = !!(table && settings.fast && state.target);
  state.view = view;
  state.moving = true;
  transition = {
    start: performance.now(),
    duration: settings.fast || reduced.matches ? 1 : 810,
    from: viewAmount,
    to: table ? 0 : 1,
  };
  el('look').hidden = true;
  desk.classList.remove('entering');
  desk.classList.add('leaving');
  game.dataset.view = view;
}
function advanceView(now) {
  if (!transition) return;
  const { start, duration, from, to } = transition;
  const f = T.MathUtils.clamp((now - start) / duration, 0, 1);
  viewAmount = from + (to - from) * f * f * (3 - 2 * f);
  if (f >= 1) {
    transition = null;
    state.moving = false;
    if (state.locked) combat.render();
    desk.classList.toggle('leaving', to === 1);
    desk.classList.toggle('entering', to === 0);
    el('look').hidden = to === 0;
    canvas.style.cursor = to === 0 ? '' : 'grab';
  }
}
function setSea(enemy) {
  cancelGesture();
  state.target = null;
  state.armed = false;
  state.enemy = enemy;
  resetZoom();
  paint();
}
function resetZoom() {
  chart.resetZoom();
  el('fit').hidden = true;
}
el('table').onclick = () => setView('table');
el('bridge').onclick = () => setView('bridge');
el('back').onclick = () => {
  if (!state.locked) setSea(false);
  setView('table');
};
el('home').onclick = () => setSea(false);
el('away').onclick = () => setSea(true);
el('fit').onclick = resetZoom;
el('recenter').onclick = () => {
  bridge.reset();
  gyro.rebase();
};
el('turn').onclick = () => {
  cancelGesture();
  rotate();
};
el('shuffle').onclick = () => {
  cancelGesture();
  resetZoom();
  state.fleet = randomFleet();
  state.selected = 0;
  paint();
};
el('confirm').onclick = () => {
  cancelGesture();
  if (state.enemy) {
    setSea(false);
    return;
  }
  if (!valid(state.fleet)) {
    notify('请先完成合法布阵', true);
    return;
  }
  combat.begin();
};

const popup = el('popup');
function dialog(reset) {
  cancelGesture();
  el('popupTitle').textContent = reset ? '重新开始？' : '操作指南';
  el('manual').hidden = reset;
  el('warning').hidden = el('cancel').hidden = !reset;
  el('ok').textContent = reset ? '重新开始' : '知道了';
  el('ok').onclick = () => {
    popup.close();
    if (reset) restart();
  };
  popup.showModal();
}
el('guide').onclick = () => dialog(false);
bindSettings(settings, combat, el('guide').onclick);
el('restart').onclick = () => dialog(true);
el('dismiss').onclick = el('cancel').onclick = () => popup.close();

const bearing = el('bearing').getContext('2d');
let heading;
function compass() {
  const deg = Math.round((((((-bridge.yaw * 180) / Math.PI) % 360) + 360) % 360) * 4) / 4;
  if (heading === deg) return;
  heading = deg;
  el('degrees').textContent = String(Math.round(deg) % 360).padStart(3, '0') + '°';
  bearing.clearRect(0, 0, 960, 90);
  bearing.font = 'bold 24px monospace';
  bearing.textAlign = 'center';
  for (let i = Math.floor(deg - 50); i <= deg + 50; i++) {
    if (i % 5) continue;
    const x = 480 + (i - deg) * 9.6;
    bearing.globalAlpha = 1 - Math.pow(Math.abs(x - 480) / 480, 3);
    bearing.fillStyle = '#deeff9';
    bearing.fillRect(x, 40, 2, i % 15 === 0 ? 25 : 13);
    if (i % 15 === 0) {
      const angle = (i + 360) % 360;
      bearing.fillText(['北', '东', '南', '西'][angle / 90] || angle, x, 29);
    }
  }
  bearing.globalAlpha = 1;
  bearing.fillStyle = '#ffbd4d';
  bearing.beginPath();
  bearing.moveTo(480, 58);
  bearing.lineTo(468, 81);
  bearing.lineTo(492, 81);
  bearing.fill();
}

// The bounding rectangle used by the chart camera comes from the exact same
// grid layout that positions the controls, including the Safari safe areas.
function resize() {
  cancelGesture();
  resetZoom();
  desk.classList.remove('entering');
  const w = game.clientWidth,
    h = game.clientHeight;
  const css = getComputedStyle(document.documentElement);
  const safe = (side) => parseFloat(css.getPropertyValue('--safe-' + side)) || 0;
  const usable = w - safe('l') - safe('r'),
    height = h - safe('b') - safe('t');
  const compact = usable / height < 1.155,
    shallow = height <= 640;
  document.body.classList.toggle('compact', compact);
  let dh,
    dw,
    tray = 0;
  const bottom = height * (compact ? 0.021 : shallow ? 0.023 : 0.038) + safe('b');
  if (compact) {
    tray = Math.max(108, Math.min(height * 0.174, usable * 0.36, 202));
    dw = Math.min(usable * 0.995, (height * 0.8 - tray) * 1.24);
    dh = Math.min(height * 0.785, dw * 1.06 + tray + 44);
  } else {
    dh = Math.min(height * (shallow ? 0.752 : 0.695), usable / (shallow ? 2.31 : 2.02));
    dw = dh * (shallow ? 2.22 : 1.929);
  }
  const top = h - dh - bottom;
  const vars = {
    top,
    left: (usable - dw) / 2 + safe('l'),
    'desk-w': dw,
    'desk-h': dh,
    u: dh / 100,
    tray,
    'panel-w': dh * (shallow ? 0.765 : 0.571),
  };
  for (const [name, value] of Object.entries(vars)) game.style.setProperty('--' + name, value + 'px');
  tune(w, h);
  renderer.setSize(w, h, false);
  weather.area = top / h;
  bridge.resize(w, h, top / h - (compact ? 0.079 : 0.095));
  chart.resize(w, h);
  chart.project(viewAmount);
}
function tune(w, h) {
  const ratio = budget.ratio(w, h, window.devicePixelRatio || 1);
  if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
  bridge.backdrop.detail(budget.quality);
  flight.backdrop.detail(budget.quality);
  chart.water.material.uniforms.quality.value = budget.quality;
  for (const model of chart.fleet) model.children[0].visible = budget.quality > 0;
}
let resizeQueued = false;
function queueResize() {
  resizeQueued = true;
}
window.addEventListener('resize', queueResize);
window.visualViewport?.addEventListener('resize', queueResize);
let last = performance.now(),
  time = 0;
function drawBridge(now, quality) {
  damage.render(now, viewAmount, settings, bridge, chart, quality, time);
  bridge.render(renderer, time, viewAmount);
  if (viewAmount < 1) chart.render(renderer, time, viewAmount);
  else compass();
}
function track(shot, elapsed, quality) {
  flight.render(renderer, time, shot, elapsed, {
    shake: settings.shake,
    quality,
    flash: shot.flash,
    night: weather.night,
    storm: weather.storm,
  });
}
function animate(now) {
  // Resizing the drawing buffer clears it. Perform that resize within the draw
  // frame so WebKit never presents an empty canvas after rotating the device.
  if (resizeQueued) {
    resizeQueued = false;
    resize();
  }
  // Adjusting the drawing buffer must not cancel a drag or change map zoom.
  if (!document.hidden && budget.sample(now - last)) tune(game.clientWidth, game.clientHeight);
  const quality = budget.quality;
  if (!reduced.matches) time += Math.max(0, Math.min((now - last) * 0.001, 0.1));
  last = now;
  combat.tick(now);
  advanceView(now);
  weather.update(now, combat, viewAmount, quality);
  weather.uniforms(bridge.backdrop, quality);
  renderer.clear();
  const shot = combat.shot?.fly ? combat.shot : null;
  if (combat.handing || flying?.skipped) {
    if (flying) fade.clear();
  } else if (shot !== flying && !reduced.matches && quality > 0) {
    if (shot) drawBridge(now, quality);
    else track(flying, flying.duration, quality);
    fade.snapshot(renderer, now);
    renderer.clear();
  }
  flying = shot;
  if (shot) track(shot, Math.max(0, now - shot.start), quality);
  else drawBridge(now, quality);
  fade.draw(renderer, now);
  requestAnimationFrame(animate);
}
paint();
resize();
animate(performance.now());
el('loading').hidden = true;
