/**
 * Original music, generated in the browser while it plays. Each sculpture has its own chord,
 * and a few quiet bells wander over it.
 */

const VOLUME = 0.5;
const FADE_SECONDS = 0.7;
const ROOT = 110;

/** Semitones above the root. One chord for each sculpture, repeating if there are more. */
const CHORDS = [
  [0, 7, 12, 15, 22],
  [-4, 3, 8, 12, 19],
  [3, 10, 15, 19, 26],
  [-2, 5, 10, 14, 21],
  [-7, 0, 5, 8, 15],
  [0, 7, 14, 15, 24],
  [-5, 2, 7, 10, 17],
  [-9, 3, 7, 12, 14],
  [1, 8, 13, 17, 20],
  [0, 7, 12, 16, 23],
] as const;

const toFrequency = (semitones: number) => ROOT * 2 ** (semitones / 12);

interface Layer {
  gain: GainNode;
  stop: (at: number) => void;
}

export class Soundtrack {
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private echo: DelayNode | null = null;
  private layer: Layer | null = null;
  private bells = 0;
  private chord: readonly number[] = CHORDS[0];
  private muted = false;

  /** Connects to the speakers ahead of time. The first connection can hold the page up for half a second. */
  prepare() {
    if (navigator.userActivation?.hasBeenActive) this.open();
  }

  /** Browsers only allow sound after a click or key press, so call this from one when possible. */
  play(index: number) {
    const context = this.open();
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    this.chord = CHORDS[index % CHORDS.length] ?? CHORDS[0];
    this.fadeOut(this.layer);
    this.layer = this.createPad(context, this.chord);
    if (!this.bells) this.bells = window.setInterval(() => this.ringBell(), 1900);
  }

  /** Fades to silence while no sculpture is in view. */
  rest() {
    this.fadeOut(this.layer);
    this.layer = null;
    window.clearInterval(this.bells);
    this.bells = 0;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (!this.context || !this.output) return;
    this.output.gain.setTargetAtTime(muted ? 0 : VOLUME, this.context.currentTime, muted ? 0.07 : 0.13);
  }

  close() {
    window.clearInterval(this.bells);
    this.bells = 0;
    this.fadeOut(this.layer);
    this.layer = null;
    const context = this.context;
    this.context = null;
    this.output = null;
    if (context) window.setTimeout(() => void context.close(), FADE_SECONDS * 1000 + 100);
  }

  private open(): AudioContext {
    if (this.context) return this.context;
    const context = new AudioContext();
    const output = context.createGain();
    output.gain.value = this.muted ? 0 : VOLUME;
    const limiter = context.createDynamicsCompressor();
    output.connect(limiter).connect(context.destination);

    const echo = context.createDelay(2);
    echo.delayTime.value = 0.62;
    const feedback = context.createGain();
    feedback.gain.value = 0.46;
    const soften = context.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = 1900;
    echo.connect(soften).connect(feedback).connect(echo);
    soften.connect(output);

    this.context = context;
    this.output = output;
    this.echo = echo;
    return context;
  }

  private createPad(context: AudioContext, chord: readonly number[]): Layer {
    const now = context.currentTime;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + 2.4);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    filter.Q.value = 0.8;
    const sweep = context.createOscillator();
    const sweepDepth = context.createGain();
    sweep.frequency.value = 0.06;
    sweepDepth.gain.value = 320;
    sweep.connect(sweepDepth).connect(filter.frequency);
    if (this.output) filter.connect(gain).connect(this.output);
    if (this.echo) gain.connect(this.echo);

    const voices = chord.flatMap((semitones, voice) =>
      [-5, 5].map((cents) => {
        const oscillator = context.createOscillator();
        const level = context.createGain();
        oscillator.type = voice === 0 ? 'triangle' : 'sawtooth';
        oscillator.frequency.value = toFrequency(semitones);
        oscillator.detune.value = cents + voice;
        level.gain.value = voice === 0 ? 0.16 : 0.032;
        oscillator.connect(level).connect(filter);
        return oscillator;
      }),
    );
    const sources = [sweep, ...voices];
    sources.forEach((source) => source.start(now));
    return { gain, stop: (at) => sources.forEach((source) => source.stop(at)) };
  }

  private fadeOut(layer: Layer | null) {
    if (!layer || !this.context) return;
    const now = this.context.currentTime;
    layer.gain.gain.cancelScheduledValues(now);
    layer.gain.gain.setTargetAtTime(0, now, FADE_SECONDS / 3);
    layer.stop(now + FADE_SECONDS * 2);
  }

  private ringBell() {
    const { context, output, echo } = this;
    if (!context || !output || !echo || this.muted || context.state !== 'running' || Math.random() < 0.3) return;
    const note = this.chord[Math.floor(Math.random() * this.chord.length)] ?? 0;
    const now = context.currentTime + Math.random() * 0.5;
    const bell = context.createOscillator();
    const level = context.createGain();
    bell.frequency.value = toFrequency(note + 24);
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(0.055, now + 0.02);
    level.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
    bell.connect(level);
    level.connect(output);
    level.connect(echo);
    bell.start(now);
    bell.stop(now + 2.7);
  }
}
