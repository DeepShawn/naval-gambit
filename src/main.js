import T from './three.js';
import { ShellCamera } from './shell.js';
import { Damage } from './damage.js';
import { CameraFade } from './transition.js';
import { FrameBudget } from './performance.mjs';
import { preferences, bindSettings } from './settings.js';
import { Weather } from './weather.js';
import { Radio } from './audio.js';
import { Combat } from './combat.js';
import { SHIPS, emptyFleet, randomFleet, valid, extent, rotationCandidate, conflict } from './rules.mjs';
import { lastFleet, rememberFleet } from './deployment.mjs';
import { buildShips } from './ships.js';
import { noiseMap } from './geometry.js';
import { Bridge } from './bridge.js';
import { Chart } from './chart.js';
import { profiles } from './profiles.js';
import { bindInput, bindGyro } from './input.js';

const el = (id) => document.getElementById(id);
const state = {
  fleet: emptyFleet(),
  vertical: SHIPS.map(() => false),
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
  chart = new Chart(buildShips(true), noise, el('chart'));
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
    '<small></small></span><span class="ship-length" aria-hidden="true">' +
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
let remembered = lastFleet();
const deployHints = el('hints').innerHTML;
const combatHints =
  '<span><i></i>落空</span><b></b><span><i class="hitDot"></i>命中</span><b></b><span><i class="wreck"></i>沉没</span>';
function paint() {
  const { fleet, selected: i, enemy, locked, preview } = state;
  game.toggleAttribute('data-enemy', enemy);
  game.toggleAttribute('data-combat', locked);
  game.toggleAttribute('data-dragging', !!preview);
  el('clearance').textContent =
    preview?.error || (fleet.some((p, j) => p && i !== j) ? '斜纹区禁放，斜角也需空一格' : '松手放到青色框内');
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
  const ready = fleet.filter(Boolean).length;
  const remaining = SHIPS.length - ready;
  game.toggleAttribute('data-empty', !ready && !enemy && !locked);
  const current = preview?.pose || fleet[i];
  el('coords').textContent = enemy
    ? '未知'
    : preview?.error === '超出海域'
      ? '—'
      : current
        ? extent(i, current)
        : SHIPS[i].callSign + ' · ' + (state.vertical[i] ? '竖放' : '横放');
  el('coords').style.color = preview?.error ? '#ffb18e' : '';
  el('modeName').textContent = combat.duo ? combat.player() + '船坞' : '舰队船坞';
  el('count').textContent = ready + ' / ' + SHIPS.length + ' 就位';
  el('clearFleet').disabled = !ready;
  el('reuse').hidden = combat.duo;
  el('reuse').disabled = !remembered;
  el('reuse').title = remembered ? '恢复上次单人开战时的阵型' : '单人开战后自动记住本次布阵';
  el('turn').title = (current?.vertical ?? state.vertical[i]) ? '改为横放' : '改为竖放';
  for (const [k, b] of buttons.entries()) {
    const ship = SHIPS[k],
      pose = k === i && preview && !preview.error ? preview.pose : fleet[k];
    b.setAttribute('aria-pressed', String(!locked && !enemy && i === k));
    b.dataset.placed = String(!!fleet[k]);
    b.disabled = enemy || locked;
    const at = pose ? extent(k, pose).replaceAll(' ', '') : '待部署';
    b.querySelector('small').textContent = ship.callSign + ' · ' + at;
    b.title = ship.callSign + '号 · ' + ship.name + ' · ' + ship.length + ' 格 · ' + at;
    b.setAttribute('aria-label', b.title);
  }
  el('confirm').disabled = !enemy && (!valid(fleet) || locked);
  el('confirm').querySelector('span').textContent = enemy
    ? '返回我方海域'
    : remaining
      ? '还差 ' + remaining + ' 艘'
      : combat.duo
        ? combat.player() + '就绪'
        : '开战';
  el('hints').style.visibility = enemy && !locked ? 'hidden' : '';
  el('station').querySelector('span').textContent = ready ? '己方 ' + ready + ' 艘就位' : '舰船正在船坞待命';
  el('back').querySelector('span').textContent = locked ? '返回海图桌' : '继续布阵';
  if (locked) combat.render();
  chart.update(state);
  damage.update(state.home);
  bridge.update(fleet, state.home, state.away);
}
function move(i, pose, rotating = false) {
  if (state.locked || state.enemy || state.moving || state.busy) return;
  const message = conflict(state.fleet, i, pose, true);
  const previous = state.fleet[i];
  if (message) {
    notify(message + (previous ? '，已保留原位' : '，已返回船坞'), true);
    if (rotating && !reduced.matches) chart.reject(i);
  } else {
    state.fleet[i] = pose;
    state.vertical[i] = pose.vertical;
    if (!previous) {
      const next = state.fleet.indexOf(null);
      if (next >= 0) state.selected = next;
    }
  }
  paint();
}
function rotate() {
  const i = state.selected;
  const pose = rotationCandidate(state.fleet, i);
  if (pose) move(i, pose, true);
  else {
    state.vertical[i] = !state.vertical[i];
    paint();
  }
}
function replaceFleet(fleet) {
  cancelGesture();
  resetZoom();
  state.fleet = fleet;
  state.selected = 0;
  state.vertical = fleet.map((p) => p?.vertical ?? false);
  state.preview = null;
  el('notice').hidden = true;
  paint();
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
  receive: () => bridge.stations.receive(),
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
  flight.clearWreck();
  combat.reset();
  weather.clear();
  audio.stopSpeech();
  audio.ambience(0, false);
  state.fleet = emptyFleet();
  state.vertical = SHIPS.map(() => false);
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
  desk.inert = true;
  transition = {
    start: performance.now(),
    duration: settings.fast || reduced.matches ? 1 : 600,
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
    desk.inert = to === 1;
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
el('overview').onclick = () => {
  bridge.toggleOverview();
  gyro.rebase();
};
el('recenter').onclick = () => {
  bridge.reset();
  gyro.rebase();
};
el('turn').onclick = () => {
  cancelGesture();
  rotate();
};
el('shuffle').onclick = () => replaceFleet(randomFleet());
el('clearFleet').onclick = () => replaceFleet(emptyFleet());
el('reuse').onclick = () => {
  if (!combat.duo && remembered) replaceFleet(remembered.map((p) => ({ ...p })));
};
el('confirm').onclick = () => {
  if (state.locked || state.moving || state.busy) return;
  cancelGesture();
  if (state.enemy) {
    setSea(false);
    return;
  }
  if (!valid(state.fleet)) {
    notify('请先完成合法布阵', true);
    return;
  }
  if (!combat.duo && rememberFleet(state.fleet)) remembered = lastFleet();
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
  pressed('overview', bridge.overview);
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
    shallow = height <= 640,
    short = !compact && height <= 460 && usable >= 550;
  document.body.classList.toggle('short', short);
  document.body.classList.toggle('compact', compact);
  let dh,
    dw,
    tray = 0;
  const bottom = height * (compact ? 0.021 : shallow ? 0.023 : 0.038) + safe('b');
  if (compact) {
    tray = Math.max(135, Math.min(height * 0.216, usable * 0.46, 226));
    dw = Math.min(usable * 0.995, (height * 0.8 - tray) * 1.24);
    dh = Math.min(height * 0.815, dw * 1.045 + tray + 48);
  } else if (short) {
    // The sea selector moves to the left of the view switch, freeing the
    // full height between the header and the safe bottom inset.
    dh = height * 0.977 - 44;
    dw = Math.min(usable * 0.986, dh * 2.08);
  } else {
    const tall = Math.min(height * 0.808, Math.max(590, height * 0.77));
    dh = Math.min(shallow ? height * 0.817 : tall, usable / (shallow ? 2.13 : 1.72));
    dw = Math.min(usable * 0.985, dh * (shallow ? 2.08 : 1.765));
  }
  const top = h - dh - bottom;
  const vars = {
    top,
    left: (usable - dw) / 2 + safe('l'),
    'desk-w': dw,
    'desk-h': dh,
    u: dh / 100,
    tray,
    'panel-w': short ? Math.min(usable * 0.38, dh * 0.824) : dh * (shallow ? 0.824 : 0.56),
    'tabs-width': Math.min(312, usable / 2 - 122),
  };
  for (const [name, value] of Object.entries(vars)) game.style.setProperty('--' + name, value + 'px');
  tune(w, h);
  renderer.setSize(w, h, false);
  weather.area = top / h;
  bridge.resize(w, h, top / h - (compact ? 0.079 : short ? 0.026 : 0.069));
  chart.resize(w, h, compact && usable < 600 ? 32 : shallow ? 28 : 44);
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
  if (flying && !shot) flight.clearWreck();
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
