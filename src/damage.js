import { seedRandom } from './geometry.js';

// Cracks grow with total damage and are stable across redraws and view changes.
export class Damage {
  level = -1;
  impactTime = -Infinity;
  constructor() {
    this.glass = document.getElementById('glass');
    this.layer = document.getElementById('damage');
    this.smoke = document.getElementById('smoke');
    this.puffs = Array.from({ length: 4 }, (_, seed) => {
      const random = seedRandom(744 + seed);
      const tile = document.createElement('canvas');
      tile.width = tile.height = 192;
      const c = tile.getContext('2d');
      for (let i = 0; i < 260; i++) {
        const theta = random() * Math.PI * 2,
          d = random() ** 0.88 * 56;
        const x = 96 + d * Math.sin(theta),
          y = 96 + d * Math.cos(theta),
          r = 8 + random() * 32;
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        const tint = y < 86 && random() > 0.53 ? '#77777c' : '#121316';
        g.addColorStop(0, tint + '2b');
        g.addColorStop(1, tint + '00');
        c.fillStyle = g;
        c.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      return tile;
    });
    this.alert = document.getElementById('alarm');
  }
  fumes(now, v, quality) {
    if (this.level < 3 || now - this.lastSmoke < [85, 48, 32][quality]) return;
    this.lastSmoke = now;
    const c = this.smoke.getContext('2d');
    c.clearRect(0, 0, 800, 450);
    const count = [8, 15, 21][quality];
    for (let j = 0; j < 2; j++) {
      const base = j === 0 ? 56 : 762;
      for (let i = 0; i < count; i++) {
        const u = (i / count + now / (j === 0 ? 4240 : 3360) + j * 0.41) % 1;
        const x = base + u * (36 + Math.sin(i * 76.98) * 62) + Math.sin(5 * u + 3 * i) * 13;
        const y = 229 + 136 * v - u * (305 + v * 115);
        const size = 39 + u * 183 + 17 * Math.sin(i * 7);
        c.globalAlpha = (1 - u) ** 1.6 * Math.min(1, u * 8) * 0.86;
        c.drawImage(this.puffs[(i + j) % 4], x - size / 2, y - size / 2, size, size);
      }
    }
    c.globalAlpha = 1;
  }
  draw(level) {
    const c = this.glass.getContext('2d');
    c.clearRect(0, 0, 1600, 900);
    const rnd = seedRandom(532);
    function branch(x, y, angle, len, iteration) {
      if (!iteration || len < 6) return;
      const x1 = x + Math.cos(angle) * len,
        y1 = y + Math.sin(angle) * len;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x1, y1);
      c.lineWidth = iteration * 0.29;
      c.strokeStyle = '#d4f5ffbd';
      c.stroke();
      if (rnd() < 0.47) branch(x1, y1, angle + (rnd() - 0.5) * 1.9, len * 0.58, iteration - 2);
      branch(x1, y1, angle + (rnd() - 0.5) * 0.74, len * (0.76 + rnd() * 0.28), iteration - 1);
    }
    for (const [threshold, x, y] of [
      [1, 275, 295],
      [3, 1304, 180],
      [7, 350, 58],
      [10, 1130, 417],
      [13, 692, 136],
      [16, 830, 336],
    ]) {
      if (level < threshold) continue;
      for (let j = 0; j < 13; j++) branch(x, y, (j + rnd() * 0.84) * 0.483, 6 + rnd() * 28, 6);
      for (let j = 0; j < 21; j++) {
        const a = rnd() * Math.PI * 2,
          r = 1 + rnd() ** 2 * 36;
        c.beginPath();
        for (let k = 0; k < 4; k++) {
          const angle = a + 0.32 * k,
            l = r * (0.67 + rnd() * 0.45);
          c.lineTo(x + Math.sin(angle) * l, y + Math.cos(angle) * l);
        }
        c.lineWidth = 0.24 + rnd() * 0.84;
        c.strokeStyle = '#e4fcff80';
        c.stroke();
      }
    }
  }
  update(home) {
    const level = home?.hits || 0;
    if (level === this.level) return;
    this.level = level;
    this.lastSmoke = -1000;
    this.draw(level);
    this.layer.hidden = !level;
    this.smoke.style.opacity = String(Math.min(0.81, Math.max(0, (level - 2) * 0.061)));
    this.glass.style.opacity = String(0.52 + 0.025 * level);
    if (!level) this.impactTime = -Infinity;
  }
  hit(flash) {
    this.flash = flash;
    this.impactTime = performance.now();
  }
  render(now, v, settings, bridge, chart, quality, time) {
    this.fumes(time * 1000, v, quality);
    const dt = Math.max(0, now - this.impactTime);
    const power = Math.max(0, 1 - dt / 1040);
    const force = settings.shake ? power ** 2 : 0;
    const jiggle = force * Math.sin(dt * 0.075);
    bridge.shake = jiggle;
    chart.shake = jiggle;
    bridge.damage = this.level;
    bridge.dimming = this.flash && settings.flash ? power : 0;
    if (!this.level) return;
    this.alert.style.opacity = String(power * (this.flash && settings.flash ? 0.85 : 0.37));
    this.glass.style.height = 39 + v * 61 + '%';
  }
}
