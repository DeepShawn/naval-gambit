// All sound effects are synthesized here. No network audio or recordings.
export class Radio {
  context = null;
  nextBeat = 0;
  covered = false;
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
    if (!Context || document.hidden || this.covered) return;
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
        // Short early reflections from the bulkheads followed by the
        // quieter, diffuse tail of a report travelling across the water.
        const send = c.createConvolver();
        const ir = c.createBuffer(2, Math.floor(c.sampleRate * 1.17), c.sampleRate);
        for (let ear = 0; ear < 2; ear++) {
          const samples = ir.getChannelData(ear);
          let bass = 0;
          for (let i = 0; i < samples.length; i++) {
            const t = i / c.sampleRate;
            bass = 0.84 * bass + 0.16 * (Math.random() * 2 - 1);
            samples[i] = t < 0.012 ? 0 : bass * 0.17 * Math.exp(-5.41 * t);
          }
          for (const [lag, strength] of [
            [0.024, 0.49],
            [0.041, -0.28],
            [0.067, 0.31],
            [0.173, 0.19],
            [0.33, -0.104],
          ]) {
            samples[Math.floor((lag + 0.003 * ear) * c.sampleRate)] = strength;
          }
        }
        send.normalize = false;
        send.buffer = ir;
        const muffled = c.createBiquadFilter();
        muffled.frequency.value = 1740;
        this.space = c.createGain();
        this.space.gain.value = 0.41;
        this.space.connect(send).connect(muffled).connect(this.output);
        this.surf = this.wind(670, 0.083, 0.057, 0.145);
        this.rumble = this.wind(123, 0.15, 0.022, 0.22);
        this.engine = this.bus(0.023);
        const rhythm = c.createOscillator(),
          depth = c.createGain();
        rhythm.frequency.value = 6.3;
        depth.gain.value = 0.009;
        rhythm.connect(depth).connect(this.engine.gain);
        rhythm.start();
        for (const f of [45, 45.6, 90.1, 135.4]) {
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
  cover(enabled) {
    this.covered = enabled;
    if (enabled) this.stopSpeech();
    if (this.context) {
      const gain = this.output.gain,
        now = this.context.currentTime;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(0, now);
      if (!enabled && this.settings.sound) gain.setTargetAtTime(0.56, now, 0.04);
    }
  }
  apply() {
    if (!this.settings.voice) this.stopSpeech();
    if (this.settings.sound) this.start();
    const c = this.context;
    if (c) this.output.gain.setTargetAtTime(!this.covered && this.settings.sound ? 0.56 : 0, c.currentTime, 0.03);
  }
  // Short noise and pressure envelopes use audio time, independent of FPS.
  pulse(hz, end, level, duration, delay = 0, noise = false, attack = 0.009, reflect = false) {
    const c = this.context;
    if (this.covered || !c || c.state !== 'running' || !this.settings.sound) return;
    const start = c.currentTime + delay;
    const gain = this.bus(0);
    if (reflect) gain.connect(this.space);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    const src = noise ? c.createBufferSource() : c.createOscillator();
    const sweep = noise ? c.createBiquadFilter() : src;
    if (noise) {
      src.buffer = this.noise;
      src.loop = true;
      src.connect(sweep);
      if (noise === 'air') {
        sweep.type = 'bandpass';
        sweep.Q.value = 1.17;
      }
    }
    sweep.frequency.setValueAtTime(hz, start);
    sweep.frequency.exponentialRampToValueAtTime(end, start + duration * 0.74);
    sweep.connect(gain);
    if (noise) src.start(start, (hz * 0.037 + delay * 3.7) % 3.4);
    else src.start(start);
    src.stop(start + duration + 0.02);
    src.onended = () => gain.disconnect();
    return gain;
  }
  ambience(storm, tense) {
    const c = this.context;
    if (this.covered || !c || c.state !== 'running' || !this.settings.sound) return;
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
    if (!distant) {
      // Breech concussion and the much shorter supersonic crack.
      this.pulse(6800, 371, 0.84, 0.31, 0, true, 0.003, true);
      this.pulse(2110, 110, 0.68, 0.38, 0.037, true, 0.007, true);
      this.pulse(154, 32, 0.54, 0.53, 0.008);
    }
    this.pulse(distant ? 648 : 1220, 144, 1.03 * low, 0.82, 0.013, true, 0.013, true);
    this.pulse(83, 27, 0.44 * low, 1.14, 0.025);
    this.pulse(451, 68, 1.56 * low, 2.09, 0.039, true, 0.027, true);
    this.pulse(535, 122, 0.67 * low, 1.48, 0.202, true, 0.082, true);
    this.pulse(313, 71, 0.53 * low, 1.72, 0.388, true, 0.12);
  }
  flyby() {
    this.cutAir();
    this.air = [
      this.pulse(3340, 549, 0.29, 1.33, 0.118, 'air', 0.47),
      this.pulse(567, 2280, 0.15, 1.14, 0.329, 'air', 0.64),
    ];
  }
  cutAir() {
    for (const bus of this.air || []) {
      if (!bus) continue;
      const now = this.context.currentTime;
      const level = bus.gain.value;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(level, now);
      bus.gain.setTargetAtTime(0, now, 0.017);
    }
    this.air = null;
  }
  impact(hit, near) {
    if (!hit) {
      this.pulse(744, 113, 0.73, 1.11, 0, true, 0.012, true);
      this.pulse(114, 38, 0.29, 0.59);
      this.pulse(1340, 200, 0.44, 1.07, 0, true, 0.031);
      this.pulse(4900, 1550, 0.28, 1.33, 0.08, true, 0.15);
      this.pulse(2780, 623, 0.21, 1.51, 0.394, true, 0.22);
      return;
    }
    this.pulse(2940, 262, near ? 1.08 : 0.8, 0.52, 0, true, 0.006, true);
    this.pulse(6424, 630, 0.63, 0.37, 0.044, true, 0.009, true);
    this.pulse(883, 215, 0.39, 0.83, 0.144, true, 0.017, true);
    this.pulse(135, 38, near ? 0.66 : 0.41, 0.83);
    this.pulse(720, 131, 1.19, 1.84, 0.056, true, 0.026, true);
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
    if (
      this.covered ||
      !this.settings.voice ||
      document.hidden ||
      !window.SpeechSynthesisUtterance ||
      !window.speechSynthesis
    )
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
