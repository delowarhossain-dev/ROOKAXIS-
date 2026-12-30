import {
  AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, WebMOutputFormat,
  canEncodeAudio, canEncodeVideo
} from "mediabunny";
import { mixTrack, sampleRate } from "./film-foley";
import { soundTrack, type Reel } from "./game-film";
import type { compositor, Look } from "./film-art";

const fps = 30;
const layouts = [
  { ext: "mp4", codec: "avc", sound: "aac" },
  { ext: "webm", codec: "vp9", sound: "opus" },
  { ext: "webm", codec: "vp8", sound: "opus" }
] as const;

export async function formatFor(width: number, height: number, sound: boolean) {
  const bitrate = width * height > 1_200_000 ? 9_500_000 : 5_200_000;
  for (const format of layouts) {
    try {
      if (await canEncodeVideo(format.codec, { width, height, bitrate, frameRate: fps }) &&
          (!sound || await canEncodeAudio(format.sound, { numberOfChannels: 2, sampleRate, bitrate: 160000 })))
        return { ...format, bitrate };
    } catch { /* A browser can expose WebCodecs but lack a particular encoder. */ }
  }
}

type Render = {
  canvas: HTMLCanvasElement;
  paint: ReturnType<typeof compositor>;
  reel: Reel;
  look: Look;
  speed: number;
  sound: boolean;
  controller: AbortController;
  progress: (percent: number) => void;
  format: NonNullable<Awaited<ReturnType<typeof formatFor>>>;
};

// Hand the encoder explicit timestamps. A slow laptop gets the same sequence
// of frames and the same stereo sync as a fast desktop, even below real time.
export async function encodeFilm({ canvas, paint, reel, look, speed, sound, controller, progress, format }: Render) {
  const { signal } = controller;
  signal.throwIfAborted();
  const seconds = reel.duration / speed;
  if (seconds > 90) throw Error("Trim to 90 seconds");
  const frames = Math.ceil(seconds * fps);
  const target = new BufferTarget();
  const output = new Output({
    format: format.ext === "mp4" ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(),
    target
  });
  const video = new CanvasSource(canvas, {
    codec: format.codec, bitrate: format.bitrate, keyFrameInterval: 1.5, latencyMode: "quality"
  });
  output.addVideoTrack(video, { frameRate: fps });
  const audio = sound ? new AudioBufferSource({ codec: format.sound, bitrate: 160000 }) : null;
  if (audio) output.addAudioTrack(audio);
  const channels = audio ? mixTrack(soundTrack(reel, look.flip), reel.duration, speed) : null;
  const cancel = () => { void output.cancel().catch(() => undefined); };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    await output.start();
    let lastProgress = 0, chunkStart = 0;
    for (let i = 0; i < frames; i++) {
      signal.throwIfAborted();
      paint(reel, (i / fps) * speed, look);
      await video.add(i / fps, 1 / fps);
      if (audio && channels && (i % 12 === 11 || i === frames - 1)) {
        const end = Math.min(channels[0].length, Math.round((i + 1) * sampleRate / fps));
        const chunk = new AudioBuffer({ length: end - chunkStart, numberOfChannels: 2, sampleRate });
        for (let side = 0; side < 2; side++) chunk.getChannelData(side).set(channels[side].subarray(chunkStart, end));
        await audio.add(chunk);
        chunkStart = end;
      }
      if (performance.now() - lastProgress > 110) {
        progress(Math.min(99, Math.floor((i + 1) * 100 / frames)));
        await new Promise<void>(resolve => setTimeout(resolve, 0));
        lastProgress = performance.now();
      }
    }
    video.close();
    audio?.close();
    await output.finalize();
    signal.throwIfAborted();
    if (!target.buffer?.byteLength) throw Error("No video");
    return new Blob([target.buffer], { type: "video/" + format.ext });
  } catch (error) {
    if (!signal.aborted) cancel();
    throw error;
  } finally {
    signal.removeEventListener("abort", cancel);
  }
}
