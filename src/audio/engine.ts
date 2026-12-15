/**
 * Fully synthesized sound: a music-box lullaby and small SFX, no audio files.
 * The engine works on any AudioContext (live, or a recording destination for video).
 */

type AudioCtor = typeof AudioContext;

export function getAudioContextCtor(): AudioCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

const BEAT = 0.8;
const BAR = BEAT * 3; // 3/4

/** Original melody, one array per bar: [midi note, beats]. 8 bars, loops. */
const MELODY: [number, number][][] = [
  [[76, 1], [79, 1], [76, 1]],
  [[74, 2], [72, 1]],
  [[71, 1], [74, 1], [79, 1]],
  [[76, 3]],
  [[79, 1], [81, 1], [79, 1]],
  [[76, 2], [72, 1]],
  [[74, 1], [71, 1], [67, 1]],
  [[72, 3]],
];

/** Chord per bar: C, F, G, C, F, C, G, C — [root, fifth, tenth] for the music-box arpeggio. */
const CHORDS: number[][] = [
  [48, 55, 64],
  [41, 48, 57],
  [43, 50, 59],
  [48, 55, 64],
  [41, 48, 57],
  [48, 55, 64],
  [43, 50, 59],
  [48, 55, 64],
];

const TINK = [2093, 2349, 2637, 3136]; // C7 D7 E7 G7
const PENTA = [1046.5, 1174.7, 1318.5, 1568]; // C6 D6 E6 G6

export interface Sfx {
  tap(when?: number): void;
  tinkle(when?: number): void;
  select(when?: number): void;
  open(when?: number): void;
  light(when?: number): void;
  line(index: number, when?: number): void;
  done(when?: number): void;
}

export interface SoundEngine {
  ctx: BaseAudioContext;
  sfx: Sfx;
  startMusic(fadeIn?: number): void;
  stopMusic(fadeOut?: number): void;
  /** Schedules `bars` bars at once (offline rendering / tests). Returns the length in seconds. */
  renderMusic(bars: number, at?: number): number;
  setVolume(value: number, ramp?: number): void;
}

function makeImpulse(ctx: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return buffer;
}

export function createEngine(ctx: BaseAudioContext, out: AudioNode): SoundEngine {
  const master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 3;
  comp.attack.value = 0.01;
  comp.release.value = 0.25;
  master.connect(comp);
  comp.connect(out);

  const musicBus = ctx.createGain();
  musicBus.gain.value = 0.9;
  const sfxBus = ctx.createGain();
  sfxBus.gain.value = 1;

  const dry = ctx.createGain();
  const reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse(ctx, 2.4, 2.8);
  const wet = ctx.createGain();
  wet.gain.value = 0.3;
  for (const bus of [musicBus, sfxBus]) {
    bus.connect(dry);
    bus.connect(reverb);
  }
  dry.connect(master);
  reverb.connect(wet);
  wet.connect(master);

  /** Soft bell / music-box tine: a few decaying sine partials. */
  function bell(
    freq: number,
    t: number,
    vel: number,
    dest: AudioNode,
    decay = 1.6,
    bright = 1,
  ): void {
    const partials: [number, number, number][] = [
      [1, 1, 1],
      [2.76, 0.26 * bright, 0.45],
      [5.4, 0.09 * bright, 0.22],
    ];
    for (const [ratio, gain, shorten] of partials) {
      if (freq * ratio > 9000) continue;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * ratio;
      const g = ctx.createGain();
      const end = t + decay * shorten;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vel * gain, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(end + 0.05);
    }
  }

  function blip(freq: number, slideTo: number, t: number, dur: number, vel: number): void {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  function pad(notes: number[], t: number, dur: number, vel: number, dest: AudioNode): void {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1000;
    lp.connect(dest);
    for (const note of notes) {
      for (const detune of [-6, 6]) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = midi(note);
        osc.detune.value = detune;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vel, t + dur * 0.4);
        g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6);
        osc.connect(g);
        g.connect(lp);
        osc.start(t);
        osc.stop(t + dur + 0.7);
      }
    }
  }

  function whoosh(t: number, dur: number, vel: number): void {
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(350, t);
    bp.frequency.exponentialRampToValueAtTime(2600, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + dur * 0.55);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(sfxBus);
    src.start(t);
  }

  const now = (when = 0) => ctx.currentTime + Math.max(0, when);

  const sfx: Sfx = {
    tap(when) {
      blip(640, 460, now(when), 0.07, 0.1);
    },
    tinkle(when) {
      // Tiny glass chimes while the globe is being shaken.
      const t = now(when);
      const f = TINK[Math.floor(Math.random() * TINK.length)]!;
      bell(f, t, 0.045 + Math.random() * 0.02, sfxBus, 0.9, 0.5);
    },
    select(when) {
      const t = now(when);
      bell(880, t, 0.12, sfxBus, 0.55, 0.5);
      bell(1318.5, t + 0.05, 0.08, sfxBus, 0.5, 0.5);
    },
    open(when) {
      const t = now(when);
      whoosh(t, 0.9, 0.13);
      [1046.5, 1318.5, 1568, 2093].forEach((f, i) =>
        bell(f, t + 0.55 + i * 0.1, 0.13, sfxBus, 1.8, 0.8),
      );
    },
    light(when) {
      const t = now(when);
      bell(784, t, 0.14, sfxBus, 2, 0.6);
      bell(1046.5, t + 0.12, 0.12, sfxBus, 2.2, 0.6);
    },
    line(index, when) {
      bell(PENTA[index % PENTA.length]!, now(when), 0.11, sfxBus, 1.5, 0.7);
    },
    done(when) {
      const t = now(when);
      [1046.5, 1318.5, 1568].forEach((f, i) => bell(f, t + i * 0.07, 0.1, sfxBus, 2.6, 0.6));
    },
  };

  function scheduleBar(t: number, index: number, dest: AudioNode): void {
    const bar = index % MELODY.length;
    let bt = t;
    for (const [note, beats] of MELODY[bar]!) {
      const human = (Math.random() - 0.5) * 0.016;
      bell(midi(note), Math.max(t, bt + human), 0.17 + Math.random() * 0.03, dest, 2.2);
      bt += beats * BEAT;
    }
    const chord = CHORDS[bar]!;
    chord.forEach((note, k) => bell(midi(note), t + k * BEAT, 0.07, dest, 1.6, 0.7));
    pad([chord[0]! + 12, chord[1]! + 12, chord[2]! - 12], t, BAR, 0.035, dest);
  }

  let session: GainNode | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let nextBar = 0;
  let barIndex = 0;

  function pump(): void {
    if (!session) return;
    while (nextBar < ctx.currentTime + 1.4) {
      scheduleBar(nextBar, barIndex++, session);
      nextBar += BAR;
    }
  }

  function fadeOutSession(fade: number): void {
    if (!session) return;
    const old = session;
    const t = ctx.currentTime;
    old.gain.cancelScheduledValues(t);
    old.gain.setValueAtTime(Math.max(old.gain.value, 0.0001), t);
    old.gain.linearRampToValueAtTime(0.0001, t + fade);
    window.setTimeout(() => old.disconnect(), (fade + 0.3) * 1000);
  }

  return {
    ctx,
    sfx,
    startMusic(fadeIn = 3) {
      if (timer !== undefined) return;
      const t = ctx.currentTime;
      session = ctx.createGain();
      session.gain.setValueAtTime(0.0001, t);
      session.gain.linearRampToValueAtTime(1, t + fadeIn);
      session.connect(musicBus);
      nextBar = t + 0.15;
      barIndex = 0;
      pump();
      timer = setInterval(pump, 250);
    },
    stopMusic(fadeOut = 1.2) {
      if (timer === undefined) return;
      clearInterval(timer);
      timer = undefined;
      fadeOutSession(fadeOut);
      session = null;
    },
    renderMusic(bars, at = 0) {
      const dest = ctx.createGain();
      dest.connect(musicBus);
      for (let i = 0; i < bars; i++) scheduleBar(at + i * BAR, i, dest);
      return bars * BAR;
    },
    setVolume(value, ramp = 0.15) {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(value, t + ramp);
    },
  };
}
