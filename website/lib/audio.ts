/**
 * Tiny synthesized sound effects. No requests, samples or music.
 * The first AudioContext is created from a click on the sound control.
 */
export type Cue = "switch" | "move" | "capture" | "reveal" | "check" | "success" | "error" | "open";
let ctx: AudioContext | undefined;
let master: GainNode | undefined;
let noise: AudioBuffer | undefined;

/** Reuse the tab's opt-in audio context for the screening room. */
export const soundContext = () => ctx;

export async function enableSound() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = .32;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .48), ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== "running") await ctx.resume();
    return ctx.state === "running";
  } catch {
    return false;
  }
}

export function silence() {
  if (ctx?.state === "running") void ctx.suspend().catch(() => undefined);
}

export function playCue(cue: Cue) {
  const engine = ctx, destination = master;
  if (!engine || !destination || !noise || engine.state !== "running") return;
  const t = engine.currentTime;
  function ring(hz: number, level: number, decay: number, delay = 0, bend = .85) {
    const tone = engine!.createOscillator();
    const volume = engine!.createGain();
    const at = t + delay;
    tone.frequency.setValueAtTime(hz, at);
    tone.frequency.exponentialRampToValueAtTime(hz * bend, at + decay);
    volume.gain.setValueAtTime(.0001, at);
    volume.gain.exponentialRampToValueAtTime(level, at + .002);
    volume.gain.exponentialRampToValueAtTime(.0001, at + decay);
    tone.connect(volume).connect(destination!);
    tone.start(at);
    tone.stop(at + decay + .005);
  }
  function knock(hz: number, duration: number, amount: number, delay = 0, attack = .001) {
    const buffer = engine!.createBufferSource();
    const filter = engine!.createBiquadFilter();
    const volume = engine!.createGain();
    const at = t + delay;
    buffer.buffer = noise!;
    filter.type = "bandpass";
    filter.frequency.value = hz;
    filter.Q.value = 1.9;
    volume.gain.setValueAtTime(.0001, at);
    volume.gain.linearRampToValueAtTime(amount, at + attack);
    volume.gain.exponentialRampToValueAtTime(.0001, at + duration);
    buffer.connect(filter).connect(volume).connect(destination!);
    buffer.start(at);
    buffer.stop(at + duration + .001);
  }
  switch (cue) {
    case "move":
    case "capture":
    case "check":
      ring(355, .45, .12, 0, .68);
      ring(789, .24, .065);
      knock(2184, .069, .85);
      if (cue === "capture") {
        ring(220, .53, .14, .047);
        knock(1568, .08, 1, .046);
      }
      if (cue === "check") ring(1120, .125, .45, .04, .994);
      break;
    case "reveal":
    case "open":
      knock(620, .46, .45, 0, .16);
      ring(151, .34, .37, 0, .36);
      break;
    case "success":
      ring(772, .19, .38, 0, 1);
      ring(1792, .055, .32, .025, 1);
      break;
    case "error": ring(143, .3, .24, 0, .47); break;
    default: knock(3380, .047, .53); ring(810, .115, .055);
  }
}
