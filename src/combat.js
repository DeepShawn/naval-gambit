import { Battle, key } from './battle.mjs';
import { coordinate, SHIPS, emptyFleet, randomFleet } from './rules.mjs';
import { chooseTarget } from './ai.mjs';

const el = (id) => document.getElementById(id);

// A press on a firing control must start and finish there. Taps on the map,
// drag releases and a second pointer during a gesture are never fire orders.
function bindPress(button, action) {
  let press = null;
  button.addEventListener('pointerdown', (e) => {
    press = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
  });
  window.addEventListener('pointerdown', (e) => {
    if (press && press.id !== e.pointerId) press = null;
  });
  const track = (e) => {
    if (press && (e.pointerId !== press.id || Math.hypot(press.x - e.clientX, press.y - e.clientY) > 8))
      press = null;
  };
  window.addEventListener('pointermove', track);
  window.addEventListener('pointerup', track);
  window.addEventListener('blur', () => {
    press = null;
  });
  window.addEventListener('pointercancel', () => {
    press = null;
  });
  button.onclick = (e) => {
    if (!button.disabled && (e.detail === 0 || press)) action();
    press = null;
  };
}

function strength(id, intel) {
  el(id).textContent = intel.remaining;
  const icons = el(id + 'Fleet');
  icons.replaceChildren(
    ...intel.wrecks.map((wreck, i) => {
      const icon = document.createElement('i');
      icon.className = wreck ? 'lost' : '';
      icon.title = SHIPS[i].name + (wreck ? ' · 已沉没' : ' · 在役');
      return icon;
    })
  );
}

export class Combat {
  game = null;
  side = 0;
  shot = null;
  reports = [];
  first = null;
  handing = false;
  get duo() {
    return this.ui.settings.mode === 'duo';
  }
  player(side = this.side) {
    return side === 0 ? '玩家一' : '玩家二';
  }
  constructor(state, ui) {
    this.state = state;
    this.ui = ui;
    const cover = el('safety'),
      fire = el('fire');
    bindPress(cover, () => {
      if (!this.ready() || state.armed) return;
      state.armed = true;
      ui.audio.arm();
      this.render();
    });
    bindPress(fire, () => {
      if (this.ready() && state.armed) this.launch(this.side, state.target);
    });
    el('handoff').oncancel = (e) => e.preventDefault();
    el('take').onclick = () => {
      if (!this.handing || el('take').disabled) return;
      el('handoff').close();
      el('game').inert = false;
      el('game').removeAttribute('data-curtain');
      this.handing = false;
      this.ui.audio.cover(false);
      if (this.game?.last?.hit) {
        this.ui.damage.hit(!ui.settings.fast && ui.weather.allowFlash(performance.now()));
        ui.audio.alarm();
      }
    };
    el('again').onclick = ui.restart;
    el('flight').onclick = () => {
      if (!this.shot?.fly) return;
      this.shot.skipped = true;
      ui.audio.cutAir();
      this.shot.start = performance.now() - this.shot.duration;
      this.tick(performance.now());
    };
  }
  ready() {
    const s = this.state;
    return !s.busy && !s.moving && s.enemy && s.view === 'table' && this.game?.canShoot(this.side, s.target);
  }
  reset() {
    this.ui.audio.cutAir();
    this.game = null;
    this.shot = null;
    this.side = 0;
    this.reports = [];
    this.first = null;
    Object.assign(this.state, {
      locked: false,
      busy: false,
      enemy: false,
      armed: false,
      target: null,
      home: null,
      away: null,
    });
    el('game').removeAttribute('data-finale');
    el('game').removeAttribute('data-lost');
    el('result').hidden = true;
  }
  // Cover the entire old scene before changing sides. Two draw frames let the
  // bridge, chart and damage layer update under an opaque, non-dismissible dialog.
  handoff(next) {
    this.ui.cancel();
    this.handing = true;
    this.ui.audio.cover(true);
    el('game').inert = true;
    el('game').setAttribute('data-curtain', '');
    el('notice').hidden = true;
    el('take').disabled = true;
    el('passTitle').textContent = '请交给' + this.player(next);
    el('passText').textContent = '海图已遮挡，等待' + this.player(next) + (this.game ? '接管舰桥。' : '部署舰队。');
    el('take').textContent = this.player(next) + (this.game ? '接管舰桥' : '开始布阵');
    el('handoff').showModal();
    this.side = next;
    this.ui.resetZoom();
    Object.assign(this.state, {
      selected: 0,
      preview: null,
      busy: false,
      enemy: !!this.game,
      locked: !!this.game,
      target: null,
      armed: false,
    });
    if (this.game) this.refresh();
    else {
      this.state.fleet = emptyFleet();
      this.state.vertical = SHIPS.map(() => false);
      this.ui.paint();
    }
    const start = performance.now();
    const reveal = () => {
      if (performance.now() - start < 420) requestAnimationFrame(reveal);
      else el('take').disabled = false;
    };
    requestAnimationFrame(() => requestAnimationFrame(reveal));
  }
  begin() {
    if (this.duo) {
      if (!this.first) {
        this.first = this.state.fleet.map((p) => ({ ...p }));
        this.handoff(1);
      } else {
        this.game = new Battle(this.first, this.state.fleet);
        this.first = null;
        this.handoff(0);
      }
      return;
    }
    this.game = new Battle(this.state.fleet, randomFleet());
    this.side = 0;
    Object.assign(this.state, { locked: true, enemy: true, armed: false, target: null });
    this.ui.resetZoom();
    this.refresh();
  }
  refresh() {
    Object.assign(this.state, this.game.view(this.side));
    this.ui.paint();
  }
  lock(cell) {
    if (this.state.busy || !this.state.enemy || this.game?.turn !== this.side) return;
    const s = this.state;
    s.armed = false;
    if (!this.game.canShoot(this.side, cell)) {
      s.target = null;
      this.ui.notify(coordinate(cell) + ' 已射击，请选择其他坐标', true);
    } else {
      s.target = s.target && key(s.target) === key(cell) ? null : { ...cell };
      if (s.target) {
        this.ui.audio.lock();
        s.armed = this.ui.settings.fast;
      }
    }
    this.ui.paint();
  }
  render() {
    const s = this.state,
      g = this.game;
    const incoming = this.shot?.side === 1 - this.side;
    const controls = el('battery');
    controls.classList.toggle('incoming', incoming);
    controls.classList.toggle('targeted', Boolean(s.target));
    controls.classList.toggle('armed', s.armed);
    const round = Math.floor(Math.max(0, g.moves - (this.shot?.result ? 1 : 0)) / 2) + 1;
    el('round').textContent = '第 ' + String(round).padStart(2, '0') + ' 回合';
    el('turnLabel').textContent = incoming
      ? '敌方行动'
      : s.busy
        ? '射击中'
        : this.duo
          ? this.player() + '行动'
          : '我方行动';
    strength('friendly', s.home);
    strength('hostile', s.away);
    el('coords').textContent = s.enemy ? (s.target ? coordinate(s.target) : '待锁定') : '我方';
    el('target').textContent = s.target ? coordinate(s.target) : '— —';
    el('directive').textContent = s.busy
      ? incoming
        ? '敌方来袭'
        : '已发射'
      : !s.enemy
        ? '切至敌方海域'
        : !s.target
          ? '点选敌方格子'
          : s.armed
            ? '按下开火'
            : '掀开保险盖';
    el('safety').disabled = !this.ready() || s.armed;
    el('fire').disabled = !this.ready() || !s.armed;
    const lines = this.reports.length
      ? this.reports
      : [{ text: '舰队就位，等待指令。' }, { text: '请在敌方海域选择坐标。' }];
    el('reports').replaceChildren(
      ...lines.map((entry) => {
        const p = document.createElement('p');
        p.textContent = entry.text;
        p.className = entry.tone || '';
        return p;
      })
    );
    el('station').querySelector('span').textContent = '第 ' + round + ' 回合 · 我方 ' + s.home.remaining + ' 艘';
  }
  launch(side, cell) {
    if (!this.game.canShoot(side, cell) || this.shot) return;
    this.ui.cancel();
    const incoming = side !== this.side;
    if (this.state.enemy === incoming) this.ui.resetZoom();
    Object.assign(this.state, { busy: true, armed: false, enemy: !incoming, target: cell });
    const fast = this.ui.settings.fast;
    const fly = !incoming && !fast;
    this.shot = {
      side,
      cell,
      incoming,
      fly,
      start: performance.now(),
      impact: fast ? 0 : incoming ? 620 : 1720,
      duration: fast ? 145 : incoming ? 1610 : 2790,
      result: null,
    };
    if (!fly) this.ui.audio.gun(incoming);
    this.shot.fired = !fly;
    el('game').toggleAttribute('data-flight', fly);
    el('flight').hidden = !fly;
    this.ui.paint();
  }
  impact(shot) {
    const result = this.game.shoot(shot.side, shot.cell);
    shot.result = result;
    const { hit, sunk, cell } = result;
    const report = sunk !== null ? '击沉' + SHIPS[sunk].name : hit ? '命中' : '落空';
    shot.message = report;
    this.ui.audio.impact(hit, shot.incoming);
    this.ui.receive();
    this.ui.audio.say((shot.incoming ? '敌方，' : '') + coordinate(cell) + '，' + report + '！');
    if (hit && shot.incoming)
      this.ui.damage.hit(!this.ui.settings.fast && this.ui.weather.allowFlash(performance.now()));
    const text =
      (this.duo ? this.player(shot.side) : shot.incoming ? '敌方' : '我方') +
      ' ' +
      coordinate(cell) +
      ' · ' +
      report;
    this.reports.unshift({ text, tone: hit ? (shot.incoming ? 'alert' : 'hit') : '' });
    this.reports.length = Math.min(this.reports.length, 2);
    this.refresh();
  }
  tick(now) {
    const shot = this.shot;
    if (!shot) return;
    const elapsed = now - shot.start;
    if (!shot.fired && elapsed >= 230) {
      this.ui.audio.gun(false);
      if (!shot.skipped && elapsed < 470) this.ui.audio.flyby();
      shot.flash = this.ui.weather.allowFlash(now);
      shot.fired = true;
    }
    if (elapsed >= shot.impact && !shot.result) this.impact(shot);
    if (elapsed < shot.duration) return;
    el('flight').hidden = true;
    el('game').removeAttribute('data-flight');
    this.shot = null;
    this.state.target = null;
    if (this.game.winner !== null) {
      this.finish();
    } else if (this.duo) {
      this.handoff(this.game.turn);
    } else if (this.game.turn !== this.side) {
      const ai = this.game.turn;
      this.launch(ai, chooseTarget(this.game.report(1 - ai), this.ui.settings.mode));
    } else {
      Object.assign(this.state, { busy: false, enemy: true, armed: false });
      this.ui.resetZoom();
      this.ui.paint();
    }
  }
  finish() {
    const won = this.game.winner === this.side;
    this.state.busy = true;
    this.ui.setView('bridge');
    this.ui.weather.finish(won);
    el('game').toggleAttribute('data-finale', true);
    el('game').toggleAttribute('data-lost', !won);
    el('result').classList.toggle('instant', this.ui.settings.fast);
    el('resultTitle').textContent = this.duo ? this.player() + '胜利' : won ? '海战胜利' : '舰队覆没';
    el('resultText').textContent = this.duo
      ? this.player(1 - this.side) + '的舰队全部沉没。'
      : won
        ? '敌方五艘舰船已全部沉没。'
        : '我方舰队全部沉没。';
    const intel = this.state.away;
    const fired = intel.marks.filter(Boolean).length;
    el('statistics').textContent =
      '共 ' +
      Math.ceil(this.game.moves / 2) +
      ' 回合 · 击沉 ' +
      (5 - intel.remaining) +
      ' 艘 · 命中率 ' +
      Math.round((100 * intel.hits) / Math.max(1, fired)) +
      '%';
    el('result').hidden = false;
  }
}
