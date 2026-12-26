// Downshift quickly during sustained low frame rates. Require several good
// sampling windows before increasing load, to avoid switching back and forth.
export class FrameBudget {
  quality = 2;
  elapsed = 0;
  count = 0;
  recovery = 0;

  ratio(width, height, dpr) {
    const pixels = [1050000, 1950000, 3400000][this.quality];
    return Math.min(dpr, [1.12, 1.52, 2][this.quality], Math.sqrt(pixels / (width * height)));
  }
  sample(delta) {
    if (delta <= 0 || delta > 1000) return false;
    this.elapsed += delta;
    this.count++;
    if (this.elapsed < 1650 || this.count < 5) return false;
    const fps = (this.count * 1000) / this.elapsed;
    this.count = this.elapsed = 0;
    const previous = this.quality;
    this.recovery = fps >= 57 ? this.recovery + 1 : 0;
    if (fps < 46 && previous > 0) this.quality--;
    if (this.recovery >= 6 && previous < 2) {
      this.quality++;
      this.recovery = 0;
    }
    return previous !== this.quality;
  }
}
