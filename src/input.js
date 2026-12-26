import { occupant, inside, conflict, SHIPS } from './rules.mjs';

// Keep captured pointers together. A gesture promoted to a pinch can never
// finish as a tap, ship move or button press when the last finger lifts.
export function bindInput({ canvas, roster, chart, bridge, state, paint, notify, rotate, move, lock, fitButton }) {
  const pointers = new Map();
  let gesture = null,
    tap = null;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const point = (e) => ({ x: e.clientX, y: e.clientY });
  const canEdit = () => !state.locked && !state.enemy;
  const editable = () => state.view === 'table' && canEdit();
  function cancel() {
    pointers.clear();
    gesture = null;
    tap = null;
    canvas.style.cursor = '';
    if (state.preview) {
      state.preview = null;
      paint();
    }
  }
  function zoom(factor, x, y) {
    if (state.view === 'bridge') bridge.magnify(factor);
    else {
      chart.magnify(factor, x, y);
      fitButton.hidden = chart.zoom < 1.001;
    }
  }
  function pinch() {
    const [a, b] = pointers.values();
    return { distance: Math.max(1, distance(a, b)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  function down(e) {
    if (state.moving || state.busy || e.button !== 0) return;
    const button = e.target.closest('.ship');
    if (button && !editable()) return;
    const p = point(e);
    (button || canvas).setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, p);
    if (pointers.size >= 2) {
      state.preview = null;
      tap = null;
      gesture = { type: 'pinch', last: pinch() };
      paint();
      return;
    }
    const start = chart.cell(p.x, p.y);
    const fromList = button !== null;
    let i = -1;
    if (editable()) i = fromList ? Number(button.dataset.index) : start ? occupant(state.fleet, start) : -1;
    const g = (gesture = {
      type: state.view === 'bridge' ? 'look' : 'chart',
      fromList,
      start,
      p,
      last: p,
      i,
      drag: false,
    });
    if (i !== -1) {
      state.selected = i;
      g.grab = fromList
        ? Math.floor((SHIPS[i].length - 1) / 2)
        : state.fleet[i].vertical
          ? start.y - state.fleet[i].y
          : start.x - state.fleet[i].x;
      paint();
    }
    canvas.style.cursor = 'grabbing';
  }
  function preview(g, p) {
    const cell = chart.cell(p.x, p.y, true);
    if (!cell || !chart.contains(p.x, p.y)) {
      if (state.preview) {
        state.preview = null;
        paint();
      }
      return;
    }
    const pose = { ...cell, vertical: state.fleet[g.i].vertical };
    if (pose.vertical) pose.y -= g.grab;
    else pose.x -= g.grab;
    const error = conflict(state.fleet, g.i, pose, true);
    if (state.preview?.pose.x === pose.x && state.preview?.pose.y === pose.y) return;
    state.preview = { pose, error };
    paint();
  }
  function motion(e) {
    const g = gesture,
      p = point(e);
    if (!pointers.has(e.pointerId) || !g) {
      if (e.pointerType === 'mouse' && e.target === canvas && !g) {
        const cell = chart.cell(p.x, p.y);
        canvas.style.cursor =
          state.view === 'bridge'
            ? 'grab'
            : cell && editable()
              ? occupant(state.fleet, cell) !== -1
                ? 'grab'
                : 'crosshair'
              : state.enemy && state.locked && cell
                ? 'crosshair'
                : chart.zoom > 1
                  ? 'grab'
                  : '';
      }
      return;
    }
    pointers.set(e.pointerId, p);
    if (g.type === 'cancel') return;
    if (g.type === 'pinch') {
      const now = pinch(),
        prev = g.last;
      zoom(now.distance / prev.distance, now.x, now.y);
      if (state.view === 'table') {
        chart.offset.x += now.x - prev.x;
        chart.offset.y += now.y - prev.y;
        chart.clampOffset();
      }
      g.last = now;
      return;
    }
    if (!g.drag && distance(p, g.p) < (e.pointerType === 'mouse' ? 4 : 7)) return;
    g.drag = true;
    tap = null;
    const dx = p.x - g.last.x,
      dy = p.y - g.last.y;
    if (g.type === 'look') bridge.look(dx, dy);
    else if (g.i !== -1) preview(g, p);
    else if (chart.zoom > 1) {
      chart.offset.x += dx;
      chart.offset.y += dy;
      chart.clampOffset();
    }
    g.last = p;
  }
  function up(e) {
    const g = gesture;
    if (!g || !pointers.has(e.pointerId)) return;
    motion(e);
    pointers.delete(e.pointerId);
    if (pointers.size) {
      gesture = { type: 'cancel' };
      return;
    }
    canvas.style.cursor = '';
    gesture = null;
    if (g.type !== 'chart' || state.busy) return;
    if (state.locked && state.enemy && g.start && !g.drag) lock(g.start);
    if (!editable()) return;
    if (g.drag) {
      const preview = state.preview;
      state.preview = null;
      if (preview) move(g.i, preview.pose);
      else if (g.i !== -1 && !g.fromList) notify('已取消移动');
    } else if (g.i !== -1) {
      const t = e.timeStamp;
      if (
        e.pointerType !== 'mouse' &&
        !g.fromList &&
        tap?.i === g.i &&
        t - tap.time < 360 &&
        distance(tap, g.p) < 24
      ) {
        rotate();
        tap = null;
      } else tap = g.fromList ? null : { ...g.p, i: g.i, time: t };
    } else if (g.start && inside(g.start)) {
      tap = null;
      move(state.selected, { ...g.start, vertical: state.fleet[state.selected].vertical });
    }
  }
  for (const target of [canvas, roster]) {
    target.addEventListener('pointerdown', down);
    target.addEventListener('pointermove', motion);
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', cancel);
    target.addEventListener('lostpointercapture', (e) => {
      if (pointers.has(e.pointerId)) cancel();
    });
    target.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  canvas.addEventListener('dblclick', (e) => {
    // Respect the operating system's double-click interval for a mouse.
    if (!tap || !editable() || gesture || state.moving || tap.i !== state.selected) return;
    const cell = chart.cell(e.clientX, e.clientY);
    if (cell && occupant(state.fleet, cell) === tap.i) {
      rotate();
      tap = null;
    }
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (gesture || state.moving || state.busy) return;
      if (state.view === 'bridge' || chart.contains(e.clientX, e.clientY)) {
        zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.032 : 0.0016)), e.clientX, e.clientY);
      }
    },
    { passive: false }
  );
  window.addEventListener('blur', cancel);
  window.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || state.busy || state.moving || e.altKey || e.metaKey || e.ctrlKey)
      return;
    if (e.key === 'Escape') {
      cancel();
      chart.resetZoom();
      fitButton.hidden = true;
      bridge.reset();
      return;
    }
    if (gesture || !editable()) return;
    if (e.key.toLowerCase() === 'r') {
      rotate();
      return;
    }
    const delta = { ArrowDown: [0, 1], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowLeft: [-1, 0] }[e.key];
    if (delta) {
      e.preventDefault();
      const i = state.selected,
        p = state.fleet[i];
      move(i, { x: p.x + delta[0], y: p.y + delta[1], vertical: p.vertical });
    }
  });
  return cancel;
}

// The orientation sensor is never requested or subscribed to on page load.
export function bindGyro(button, bridge, notify) {
  const API = window.DeviceOrientationEvent;
  const mobileSensor =
    API?.requestPermission || navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
  if (!API || !window.isSecureContext || !mobileSensor) return { stop() {}, rebase() {} };
  button.hidden = false;
  let previous = null,
    enabled = false,
    timer;
  function rebase() {
    previous = null;
  }
  function read(e) {
    if (e.alpha == null || e.beta == null || e.gamma == null) return;
    clearTimeout(timer);
    // Forward direction of the rear camera in device orientation coordinates.
    const rad = Math.PI / 180,
      a = e.alpha * rad,
      b = e.beta * rad,
      g = e.gamma * rad;
    const x = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
    const y = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
    const yaw = Math.atan2(-x, y),
      pitch = Math.asin(-Math.cos(b) * Math.cos(g));
    if (previous) {
      const delta = yaw - previous.yaw;
      bridge.yaw += Math.atan2(Math.sin(delta), Math.cos(delta));
      bridge.pitch = Math.max(-0.49, Math.min(0.48, bridge.pitch + pitch - previous.pitch));
    }
    previous = { yaw, pitch };
  }
  function stop() {
    window.removeEventListener('deviceorientation', read);
    clearTimeout(timer);
    enabled = false;
    previous = null;
    button.setAttribute('aria-pressed', 'false');
  }
  button.onclick = async () => {
    if (enabled) {
      stop();
      return;
    }
    try {
      if (API.requestPermission && (await API.requestPermission()) !== 'granted') throw new Error();
      if (button.closest('[hidden]')) return;
      enabled = true;
      window.addEventListener('deviceorientation', read);
      button.setAttribute('aria-pressed', 'true');
      timer = setTimeout(() => {
        stop();
        notify('未收到传感器数据，可拖动环顾');
      }, 3000);
    } catch {
      stop();
      notify('未获陀螺仪授权，可拖动环顾');
    }
  };
  return { stop, rebase };
}
