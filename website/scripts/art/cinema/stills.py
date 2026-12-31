"""Print the little gallery stills from the finished widescreen edits."""
import io
import argparse
import os
import subprocess
from pathlib import Path
from PIL import Image

studio = Path(__file__).resolve().parents[3] / 'public' / 'studio'
# (master, frame time, crop centre in a 320 x 180 viewfinder). Avoid the
# original titles, running numbers, subtitles and the solution to each study.
shots = {
    'queen': ('queen', 1.75, 247, 85),
    'fourth': ('fourth', 2.7, 248, 78),
    'square': ('rookaxis', 1, 235, 78),
    'passing': ('passing', 1.5, 222, 97),
    'castle': ('castle', 1.25, 223, 92),
    'duet': ('duet', 5.94, 227, 91),
}

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--film',choices=[*shots,'all'],default='all')
args = parser.parse_args()
for name, (master, second, x, y) in shots.items():
    if args.film not in ('all', name):
        continue
    frame = subprocess.check_output([
        os.getenv('FFMPEG', 'ffmpeg'), '-nostdin', '-v', 'error', '-ss', str(second),
        '-i', str(studio / (master + '.mp4')), '-frames:v', '1',
        '-f', 'image2pipe', '-vcodec', 'png', '-'
    ])
    photo = Image.open(io.BytesIO(frame))
    bounds = ((x-72)*photo.width/320, (y-51)*photo.height/180,
              (x+72)*photo.width/320, (y+51)*photo.height/180)
    still = photo.crop(bounds).resize((360,255), Image.Resampling.LANCZOS)
    target = studio / (name + '-still.webp')
    still.save(target, quality=88, method=6)
    print(target.name, target.stat().st_size, 'bytes')
