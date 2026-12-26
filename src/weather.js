import T from './three.js';
import { seedRandom } from './geometry.js';

const ease = (x, a, b) => T.MathUtils.smoothstep(x, a, b);

// Lightning is time-driven only. No visual or audio effect receives the
// coordinates of any unhit opponent ship.
export class Weather {
  night = 0;
  storm = 0;
  dawn = 0;
  lightning = 0;
  nextBolt = 0;
  constructor(settings, audio) {
    this.settings = settings;
    this.audio = audio;
    this.canvas = document.getElementById('weather');
    this.c = this.canvas.getContext('2d');
    const rand = seedRandom(7000);
    this.rain = Array.from({ length: 810 }, () => [rand(), rand(), rand(), rand()]);
    this.clear();
  }
  clear() {
    this.ending = null;
    this.night = this.storm = this.lightning = this.dawn = this.nextBolt = 0;
    this.progress = 0;
    this.last = performance.now();
    this.boltAt = -Infinity;
    this.flashAt = -Infinity;
    this.canvas.hidden = true;
  }
  finish(won) {
    this.ending = { won, start: performance.now() };
  }
  allowFlash(now) {
    // All transient high-intensity lights share a minimum separation.
    if (!this.settings.flash || now - this.flashAt < 550) return false;
    this.flashAt = now;
    return true;
  }
  update(now, combat, view, quality) {
    const s = combat.state,
      g = combat.game;
    if (!g) {
      if (this.ending) this.clear();
      return;
    }
    const totalHits = s.home.hits + s.away.hits;
    const change = 1 - Math.exp(-Math.max(0, now - this.last) * 0.00084);
    this.last = now;
    const progress = (this.progress = T.MathUtils.lerp(
      this.progress,
      Math.max(totalHits / 30, g.moves / 141),
      this.settings.fast ? 1 : change
    ));
    const elapsed = this.ending ? (now - this.ending.start) / 1000 : 0;
    const finale = this.ending ? (this.settings.fast ? 1 : ease(elapsed, 0.16, 3.7)) : 0;
    this.dawn = this.ending?.won ? finale : 0;
    const flood = this.ending && !this.ending.won ? finale : 0;
    const night = ease(progress, 0.045, 0.42) * (1 - this.dawn);
    const storm = ease(progress, 0.37, 0.77) * (1 - this.dawn);
    this.night = night;
    this.storm = storm;
    const tense = Math.min(s.home.remaining, s.away.remaining) <= 2;
    if (
      !this.settings.fast &&
      !combat.handing &&
      !this.ending &&
      !combat.shot &&
      (progress > 0.76 || tense) &&
      now >= this.nextBolt
    ) {
      this.nextBolt = now + 5000 + Math.random() * 4700;
      if (this.allowFlash(now)) {
        this.boltAt = now;
        this.boltBearing = Math.random() * 0.61 - 0.305;
        this.audio.thunder();
      }
    }
    this.lightning = this.settings.flash ? Math.max(0, 1 - (now - this.boltAt) / 360) ** 2 : 0;
    this.audio.ambience(storm, tense && !this.ending);
    const area = combat.shot?.fly ? 1 : T.MathUtils.lerp(this.area || 0.258, 0.6, view);
    this.draw(now * 0.001, area, quality, flood);
  }
  uniforms(backdrop, quality) {
    const u = backdrop.material.uniforms;
    u.night.value = this.night;
    u.storm.value = this.storm;
    u.dawn.value = this.dawn;
    u.lightning.value = this.lightning;
    u.bolt.value = this.boltBearing || 0;
    u.quality.value = quality;
  }
  draw(t, area, quality, flood) {
    const canvas = this.canvas,
      c = this.c;
    canvas.hidden = this.storm < 0.04 && flood === 0;
    if (canvas.hidden) return;
    const w = Math.min(innerWidth, 1500),
      h = Math.round((w * innerHeight) / innerWidth);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    c.clearRect(0, 0, w, h);
    c.save();
    c.beginPath();
    c.rect(0, 0, w, area * h);
    c.clip();
    const count = Math.round(this.storm * [160, 400, 810][quality] * area);
    for (let j = 0; j < 3; j++) {
      c.lineWidth = 0.55 + j * 0.41;
      c.strokeStyle = 'rgba(180,215,236,' + (0.09 + j * 0.053) + ')';
      c.beginPath();
      for (let i = j; i < count; i += 3) {
        const [a, b, d, r] = this.rain[i];
        const travel = t * (1.16 + r * 0.47 + j * 0.43);
        const x = ((((a - 0.18 * travel) % 1) + 1) % 1) * w;
        const y = (((b + travel) % (area + 0.17)) - 0.1) * h;
        const l = (6 + d * 15) * (j + 2) * 0.42;
        c.moveTo(x, y);
        c.lineTo(x - l * 0.224, y + l);
      }
      c.stroke();
    }
    c.restore();
    if (!flood) return;
    for (let j = 0; j < 3; j++) {
      const level = h * (1.1 - flood * 1.19) + j * 14;
      const fill = c.createLinearGradient(0, level - 15, 0, h + 10);
      fill.addColorStop(0, '#527889c7');
      fill.addColorStop(0.08, '#082a40c9');
      fill.addColorStop(1, '#020914f9');
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w + 6; x += 6)
        c.lineTo(x, level + 12 * Math.sin(t * 2.6 + j + x * 0.018) + 7 * Math.sin(x * 0.044 - t * 3));
      c.lineTo(w, h);
      c.closePath();
      c.fill();
    }
    c.fillStyle = 'rgba(0,4,11,' + flood * 0.77 + ')';
    c.fillRect(0, 0, w, h);
  }
}
