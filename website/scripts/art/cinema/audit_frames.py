"""Review encoded frames independently of the renderer and sampling previews."""
import argparse
import json
import os
import subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[3]
out = root / "output" / "cinema"
out.mkdir(parents=True, exist_ok=True)
beats = json.loads(Path(__file__).with_name("beats.json").read_text("utf-8"))
cli = argparse.ArgumentParser()
cli.add_argument("film", choices=list(beats))
cli.add_argument("--layout", choices=["landscape", "portrait", "both"], default="both")
args = cli.parse_args()
edit = beats[args.film]
starts = edit["cuts"]
fps = 30
samples = [round((a + (b-a)*u)*fps) for a,b in zip(starts, starts[1:]) for u in (0.3, 0.75)]

def review(vertical):
    w,h = (208,260) if vertical else (352,198)
    name = args.film + ("-portrait" if vertical else "")
    columns = 6 if vertical else 4
    sheet = Image.new("RGB", (w*columns, (h+17)*-(-len(samples)//columns)), "#0b100d")
    pen = ImageDraw.Draw(sheet)
    proc = subprocess.Popen([
        os.getenv("FFMPEG", "ffmpeg"), "-nostdin", "-v", "error", "-xerror", "-threads", "2",
        "-i", str(root / "public" / "studio" / (name+".mp4")),
        "-vf", f"scale={w}:{h}", "-pix_fmt", "rgb24", "-an", "-f", "rawvideo", "-"
    ], stdout=subprocess.PIPE)
    previous, darkest, count = None, 255, 0
    repeats, black = [], []
    try:
        while True:
            frame = proc.stdout.read(w*h*3)
            if not frame:
                break
            if len(frame) != w*h*3:
                raise ValueError("Incomplete frame")
            if frame == previous:
                repeats.append(count)
            mean = float(np.frombuffer(frame, dtype=np.uint8).mean())
            darkest = min(darkest,mean)
            if mean < 4:
                black.append(count)
            if count in samples:
                i = samples.index(count)
                x,y = i%columns*w, i//columns*(h+17)
                sheet.paste(Image.frombytes("RGB", (w,h), frame),(x,y))
                pen.text((x+3,y+h+1), f"{count/fps:05.2f}s    #{count}", fill="#d3dfcb")
            previous, count = frame, count+1
    finally:
        proc.stdout.close()
        if proc.wait() != 0:
            raise RuntimeError(name+" decode failed")
    if count != round(edit["duration"]*fps):
        raise ValueError(f"Unexpected number of frames in {name}: {count}")
    summary = dict(file=name, frames=count, decoded_size=[w,h], lowest_mean=round(darkest,3),
                   same_as_previous=repeats, near_black=black)
    (out / (name+"-frames.json")).write_text(json.dumps(summary, indent=2), "utf-8")
    sheet.save(out/(name+"-decoded.jpg"),quality=93)
    print(json.dumps(summary))

if args.layout != "portrait":
    review(False)
if args.layout != "landscape":
    review(True)
