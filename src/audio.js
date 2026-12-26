// All sound effects are synthesized here. No network audio or recordings.
export class Radio {
  context = null;
  nextBeat = 0;
  constructor(settings) {
    this.settings = settings;
    const unlock = () => {
      if (this.settings.sound) this.start();
      if (this.settings.voice && 'speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.stopSpeech();
        this.context?.suspend().catch(() => {});
      } else if (this.settings.sound) this.start();
    });
  }
  start() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context || document.hidden) return;
    if (!this.context) {
      try {
        const c = (this.context = new Context());
        this.output = c.createGain();
        this.output.gain.value = 0.56;
        const limiter = c.createDynamicsCompressor();
        this.output.connect(limiter).connect(c.destination);
        this.noise = c.createBuffer(1, Math.floor(c.sampleRate * 3.7), c.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.surf = this.wind(670, 0.083, 0.057, 0.145);
        this.rumble = this.wind(123, 0.15, 0.022, 0.22);
        this.engine = this.bus(0.036);
        for (const f of [46, 46.8, 91]) {
          const osc = c.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = f;
          osc.connect(this.engine);
          osc.start();
        }
      } catch (e) {
        this.context = null;
        return;
      }
    }
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
  }
  bus(gain) {
    const node = this.context.createGain();
    node.gain.value = gain;
    node.connect(this.output);
    return node;
  }
  wind(cutoff, level, swing, rate) {
    const c = this.context,
      gain = this.bus(level),
      amp = c.createGain(),
      lfo = c.createOscillator();
    const src = c.createBufferSource(),
      filter = c.createBiquadFilter();
    src.buffer = this.noise;
    src.loop = true;
    filter.frequency.value = cutoff;
    src.connect(filter).connect(gain);
    amp.gain.value = swing;
    lfo.frequency.value = rate;
    lfo.connect(amp).connect(gain.gain);
    lfo.start();
    src.start(0, Math.random() * 3);
    return gain;
  }
  apply() {
    if (!this.settings.voice) this.stopSpeech();
    if (this.settings.sound) this.start();
    const c = this.context;
    if (c) this.output.gain.setTargetAtTime(this.settings.sound ? 0.56 : 0, c.currentTime, 0.03);
  }
  // Short noise and pressure envelopes use audio time, independent of FPS.
  pulse(hz, end, level, duration, delay = 0, noise = false, attack = 0.009) {
    const c = this.context;
    if (!c || c.state !== 'running' || !this.settings.sound) return;
    const start = c.currentTime + delay;
    const gain = this.bus(0);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    const src = noise ? c.createBufferSource() : c.createOscillator();
    const sweep = noise ? c.createBiquadFilter() : src;
    if (noise) {
      src.buffer = this.noise;
      src.loop = true;
      src.connect(sweep);
    }
    sweep.frequency.setValueAtTime(hz, start);
    sweep.frequency.exponentialRampToValueAtTime(end, start + duration * 0.74);
    sweep.connect(gain);
    src.start(start);
    src.stop(start + duration + 0.02);
    src.onended = () => gain.disconnect();
  }
  ambience(storm, tense) {
    const c = this.context;
    if (!c || c.state !== 'running' || !this.settings.sound) return;
    if (
      this.storm === undefined ||
      Math.abs(this.storm - storm) > 0.008 ||
      ((storm === 0 || storm === 1) && storm !== this.storm)
    ) {
      this.surf.gain.setTargetAtTime(0.083 + 0.23 * storm, c.currentTime, 0.8);
      this.rumble.gain.setTargetAtTime(0.15 + 0.24 * storm, c.currentTime, 0.8);
      this.storm = storm;
    }
    if (tense && c.currentTime > this.nextBeat) {
      this.pulse(87, 42, 0.29, 0.29);
      this.pulse(71, 38, 0.23, 0.24, 0.16);
      this.nextBeat = c.currentTime + 0.73;
    }
  }
  thunder() {
    this.pulse(328, 74, 0.92, 3.52, 0.48, true, 0.11);
    this.pulse(121, 53, 0.86, 2.4, 1.04, true, 0.19);
  }
  lock() {
    this.pulse(890, 680, 0.055, 0.123);
  }
  arm() {
    this.pulse(3400, 290, 0.29, 0.13, 0, true);
    this.pulse(940, 270, 0.13, 0.105, 0.079);
    this.pulse(1820, 520, 0.42, 0.19, 0.097, true);
  }
  gun(distant) {
    const low = distant ? 0.51 : 1;
    this.pulse(distant ? 870 : 6500, 238, 0.91 * low, 0.52, 0, true, 0.004);
    this.pulse(108, 29, 0.71 * low, 0.9);
    this.pulse(461, 65, 1.65 * low, 2.09, 0.029, true);
    this.pulse(640, 127, 0.54 * low, 1.41, 0.18, true);
  }
  impact(hit, near) {
    if (!hit) {
      this.pulse(1340, 200, 0.34, 1.07, 0, true, 0.031);
      this.pulse(4900, 1550, 0.23, 1.33, 0.08, true, 0.15);
      return;
    }
    this.pulse(2940, 262, near ? 1.11 : 0.8, 0.52, 0, true);
    this.pulse(135, 38, near ? 0.66 : 0.41, 0.83);
    this.pulse(720, 131, 1.19, 1.84, 0.056, true);
    if (near) this.alarm();
  }
  alarm() {
    this.pulse(405, 703, 0.126, 0.43, 0.12, false, 0.11);
    this.pulse(405, 703, 0.117, 0.47, 0.53, false, 0.11);
  }
  stopSpeech() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }
  say(text) {
    if (!this.settings.voice || document.hidden || !window.SpeechSynthesisUtterance || !window.speechSynthesis)
      return;
    const synth = window.speechSynthesis;
    const line = new SpeechSynthesisUtterance(text);
    line.lang = 'zh-CN';
    line.rate = 1.19;
    line.pitch = 0.86;
    line.volume = 0.85;
    const voice = synth.getVoices().find((v) => /^zh[-_]CN/i.test(v.lang));
    if (voice) line.voice = voice;
    if (synth.pending) synth.cancel();
    synth.speak(line);
  }
}
