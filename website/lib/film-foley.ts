import type { Effect } from "./game-film";

export const sampleRate = 48000;
type Kind = Effect["kind"];
const lengths = { open: .84, slide: .43, take: .34, wood: .28, check: .76, crown: .69, tick: .13 };
const cache = new Map<Kind, Float32Array>();

// Seeded, non-musical Foley. Damped modes approximate a hardwood impact.
// Use the same PCM for browser playback and the exported stereo track.
export function sample(kind: Kind) {
  const cached = cache.get(kind);
  if (cached) return cached;
  const duration = lengths[kind];
  const pcm = new Float32Array(Math.round(sampleRate * duration));
  let seed = 7531, low = 0, mid = 0;
  const resonances = kind === "wood" ? [243, 612, 1283, 2164] : kind === "take" ? [176, 468, 983, 1776] :
    kind === "crown" ? [138, 683, 1630, 3426] : [105, 542, 1383, 2705];
  for (let i = 0; i < pcm.length; i++) {
    const t = i / sampleRate, life = t / duration;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = seed / 2147483648 - 1;
    low += .026 * (white - low);
    mid += .23 * (white - mid);
    const wind = (low * .86 + (mid - low) * .094);
    if (kind === "tick") {
      // A felt-damped clock lever with a softer rebound.
      const click = Math.exp(-t * 145) + .36 * Math.exp(-Math.abs(t - .022) * 265);
      pcm[i] = Math.min(1, t * 1900) * click * (.29 * (mid - low) + .16 * Math.sin(2 * Math.PI * 1353 * t));
      continue;
    }
    if (kind === "open" || kind === "slide") {
      const swell = Math.sin(life * Math.PI) ** 2;
      pcm[i] = kind === "slide" ? wind * swell * .31 :
        swell * (wind * .54 + .09 * Math.sin(2 * Math.PI * t * (98 - t * 42)));
      continue;
    }
    const attack = Math.min(1, t * (kind === "check" ? 90 : 1240));
    const impulse = kind === "check" ? 0 : .49 * (mid - low) * Math.exp(-t * 105);
    let knock = 0;
    for (let j = 0; j < 4; j++) {
      const hz = resonances[j] * (1 + .028 * Math.exp(-t * 44));
      const decay = kind === "check" || kind === "crown" ? 8 + j : 33 + 14 * j;
      knock += Math.sin(hz * 2 * Math.PI * t) * Math.exp(-t * decay) * (.29 / (1 + j * .76));
    }
    pcm[i] = (impulse + knock) * attack * (kind === "check" ? .47 : .92) * Math.min(1, (1 - life) * 8);
  }
  cache.set(kind, pcm);
  return pcm;
}

function gains(pan: number) {
  return [Math.sqrt((1 - pan) * .5), Math.sqrt((1 + pan) * .5)];
}

export function mixTrack(effects: Effect[], duration: number, speed: number) {
  const n = Math.ceil(duration * sampleRate / speed);
  const channels = [new Float32Array(n), new Float32Array(n)];
  for (const { time, kind, pan } of effects) {
    const first = Math.round(time * sampleRate / speed);
    const sound = sample(kind);
    const [l, r] = gains(pan);
    for (let i = 0; i < sound.length && first + i < n; i++) {
      channels[0][first + i] += sound[i] * l;
      channels[1][first + i] += sound[i] * r;
    }
  }
  return channels;
}

export function liveFoley(engine: AudioContext) {
  const active = new Set<AudioBufferSourceNode>();
  const clips = new Map<Kind, AudioBuffer>();
  return {
    play({ kind, pan }: Effect) {
      if (engine.state !== "running") return;
      if (!clips.has(kind)) {
        const sound = sample(kind);
        const buffer = engine.createBuffer(1, sound.length, sampleRate);
        buffer.getChannelData(0).set(sound);
        clips.set(kind, buffer);
      }
      const node = engine.createBufferSource(), position = engine.createStereoPanner();
      node.buffer = clips.get(kind)!;
      position.pan.value = pan;
      node.connect(position).connect(engine.destination);
      active.add(node);
      node.onended = () => { active.delete(node); node.disconnect(); position.disconnect(); };
      node.start();
    },
    stop() { for (const node of active) node.stop(); active.clear(); }
  };
}
