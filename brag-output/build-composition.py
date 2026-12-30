"""Rebuild the editable film from ROOKAXIS's real SVG piece geometry.

No media, model calls or network access. Run from any directory after installing
the website's locked npm dependencies. Generated HTML remains editable in Studio.
"""
import json
from pathlib import Path
import re
import shutil

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
OUT = HERE / "composition"
SCENES = OUT / "compositions"
ASSETS = OUT / "assets"
SCENES.mkdir(parents=True, exist_ok=True)
(ASSETS / "fonts").mkdir(parents=True, exist_ok=True)
source = (REPO / "website/components/ChessPieceSvg.tsx").read_text(encoding="utf-8")
shapes = dict((kind, (a, b)) for kind, a, b in re.findall(r'([prnbqk]):\["([^"]+)","([^"]+)"\]', source))
assert len(shapes) == 6, "Piece source changed; review the source adapter"

for package, filename, target in [
    ("@fontsource-variable/geist", "geist-latin-wght-normal.woff2", "geist.woff2"),
    ("@fontsource/instrument-serif", "instrument-serif-latin-400-italic.woff2", "serif.woff2"),
]:
    root = REPO / "website/node_modules" / package
    shutil.copyfile(root / "files" / filename, ASSETS / "fonts" / target)
    license_path = next((p for p in (root / "LICENSE", root / "OFL.txt", root / "LICENSE.txt") if p.exists()), None)
    assert license_path, f"Missing font license: {package}"
    shutil.copyfile(license_path, ASSETS / "fonts" / (target + ".LICENSE"))


def piece(kind, name, x, y):
    a, b = shapes[kind.lower()]
    white = kind.isupper()
    crown = "".join(f'<circle cx="{cx}" cy="{cy}" r="2.45" stroke-width="1.65"/>' for cx, cy in [(7, 12), (15, 9), (24, 6), (33, 9), (41, 12)]) if kind.lower() == "q" else ""
    return f'''<svg id="{name}" class="piece" viewBox="0 0 48 48" style="left:{x}px;top:{y}px" aria-hidden="true"><g stroke-linejoin="round" stroke-linecap="round" fill="{'#fffef8' if white else '#202320'}" stroke="#141712" stroke-width="1.95"><path d="{a}"/>{crown}<path d="{b}" stroke="{'#171a15' if white else '#eeeede'}" fill="none" stroke-width="{'1.85' if white else '1.45'}"/></g></svg>'''


def board(prefix, played=False):
    tiles = "".join(f'<div class="square {"light" if (r+c)%2==0 else "dark"}"></div>' for r in range(8) for c in range(8))
    men = []
    for r, row in enumerate(["rnbqkbnr", "pppppppp", "........", "........", "........", "........", "PPPPPPPP", "RNBQKBNR"]):
        for c, k in enumerate(row):
            if k == ".":
                continue
            name = f"{prefix}-{chr(97+c)}{8-r}"
            x, y = c*80, r*80
            if played and name.endswith("e2"):
                y -= 160
            if played and name.endswith("e7"):
                y += 160
            if played and name.endswith("g1"):
                x -= 80; y -= 160
            men.append(piece(k, name, x, y))
    return '<div class="board">' + tiles + "".join(men) + '</div>'


style = '''
@font-face{font-family:Geist;src:url('assets/fonts/geist.woff2');font-weight:100 900}
@font-face{font-family:Instrument;src:url('assets/fonts/serif.woff2');font-weight:400;font-style:italic}
*{box-sizing:border-box} #root{position:absolute;inset:0;background:var(--ground,#0b0c0b);color:var(--paper,#f2f3ed);font-family:Geist,sans-serif;padding:84px 112px}
h1,h2,p{margin:0} .brand{font-size:32px;font-weight:780;letter-spacing:-1.7px}.brand i{font-style:normal;color:var(--acid,#c3f952)}
.top{display:flex;align-items:center;justify-content:space-between;padding-bottom:25px;border-bottom:1px solid #42473d}
.label{font-size:28px;color:#b1b3ad;letter-spacing:1.8px;text-transform:uppercase;font-weight:450}.acid{color:var(--acid,#c3f952)}
.board{width:640px;height:640px;position:relative;display:grid;grid-template-columns:repeat(8,80px);grid-template-rows:repeat(8,80px);outline:12px solid #292e24}
.square.light{background:#c7cdb8}.square.dark{background:#7e8b68}.piece{position:absolute;width:80px;height:80px}
.stage{position:absolute;left:156px;top:248px}.player{height:54px;display:flex;justify-content:space-between;align-items:center;font-size:28px;color:#f2f3ed}
.player:first-child{margin-top:-64px;margin-bottom:10px}.player:last-child{margin-top:12px}.tag{font-size:28px;color:#c3f952}
.copy{position:absolute;left:946px;top:294px;width:760px}h1{font-size:112px;line-height:1.03;letter-spacing:-6px;font-weight:680}h2{font-size:94px;line-height:1.05;letter-spacing:-4.5px;font-weight:620}
em{font-family:Instrument,serif;color:#c3f952;font-weight:400}.desc{font-size:32px;line-height:1.5;color:#b1b3ad;margin-top:30px;max-width:680px}
.rail{margin-top:44px;width:620px;border-top:1px solid #42473d;padding-top:26px}.rail-head{display:flex;justify-content:space-between;font-size:28px;color:#b1b3ad;margin-bottom:22px}
.moves{display:grid;grid-template-columns:70px 220px 200px;row-gap:12px;font-size:34px;line-height:1.5}.moves .number{color:#b1b3ad}.move{padding:2px 20px}.selected{background:#c3f952;color:#121311;border-radius:5px}
.footer{position:absolute;bottom:62px;left:112px;right:112px;display:flex;justify-content:space-between;font-size:28px;color:#b1b3ad}
#root[data-composition-id="review"] h2{font-size:80px}
#root[data-composition-id="review"] .desc{font-size:30px;line-height:1.3;margin-top:24px}
#root[data-composition-id="review"] .rail{margin-top:28px;padding-top:18px}
'''


def scene(name, body, animations):
    text = f'''<template><style>{style}</style><div id="root" data-composition-id="{name}" data-width="1920" data-height="1080">{body}</div><script>
const tl=gsap.timeline({{paused:true}});
{animations}
window.__timelines["{name}"]=tl;
</script></template>'''
    (SCENES / f"{name}.html").write_text(text, encoding="utf-8")


top = '<div class="top"><div class="brand">ROOK<i>AXIS</i></div><div class="label">The chess workspace</div></div>'
scene("hook", top + '''<div id="hook-copy" style="position:absolute;left:152px;top:316px;width:800px"><div class="label acid" style="margin-bottom:28px">Play · Learn · Study</div><h1>One board.<br>Your next<br><em>move.</em></h1></div><div id="hook-board" style="position:absolute;right:152px;top:258px">''' + board("hook") + '''</div><div class="footer"><span>A clearer view of chess.</span><span>01 / 04</span></div>''', '''
tl.fromTo("#hook-copy",{y:26,opacity:.7},{y:0,opacity:1,duration:.45,ease:"power3.out"},0);
tl.fromTo("#hook-board",{x:38,opacity:.65},{x:0,opacity:1,duration:.6,ease:"power3.out"},0);
''')

scene("play", top + '<div class="stage">' + '<div class="player"><span>Black</span><span class="tag">Pass-and-play</span></div>' + board("play") + '<div class="player"><span>White</span><span class="tag">Local game</span></div></div>' + '''<div class="copy"><div class="label acid" style="margin-bottom:28px">01 — Play</div><h2 id="play-title">Make a move.<br><em>Keep the game.</em></h2><p class="desc">Pass the board. Follow every move.</p><div class="rail"><div class="rail-head"><span>Moves</span><span>Standard chess</span></div><div class="moves"><span class="number">1.</span><span id="move-e4" class="move">e4</span><span id="move-e5" class="move">e5</span><span class="number">2.</span><span id="move-nf3" class="move selected">Nf3</span></div></div></div><div class="footer"><span>Play / Pass-and-play</span><span>02 / 04</span></div>''', '''
tl.fromTo("#play-title",{y:18,opacity:0},{y:0,opacity:1,duration:.4,ease:"power3.out"},0);
tl.fromTo("#play-e2",{y:0},{y:-160,duration:.5,ease:"power3.inOut"},1);
tl.fromTo("#play-e7",{y:0},{y:160,duration:.5,ease:"power3.inOut"},2.5);
tl.fromTo("#play-g1",{x:0,y:0},{x:-80,y:-160,duration:.55,ease:"power3.inOut"},4);
tl.fromTo("#move-e4",{opacity:0},{opacity:1,duration:.2},1.5);
tl.fromTo("#move-e5",{opacity:0},{opacity:1,duration:.2},3);
tl.fromTo("#move-nf3",{opacity:0},{opacity:1,duration:.2},4.55);
''')

scene("review", top + '<div class="stage"><div class="player"><span>Open game</span><span class="tag">Review</span></div>' + board("review", True) + '''<div class="player"><span>1. e4 e5 2. Nf3</span><span class="tag">Move 3</span></div></div><div class="copy"><div class="label acid" style="margin-bottom:28px">02 — Understand</div><h2><span id="review-a" style="display:block">Play.</span><span id="review-b" style="display:block">Practice.</span><em id="review-c" style="display:block">Review.</em></h2><p class="desc">Keep the position.<br>Explore what comes next.</p><div class="rail"><div class="rail-head"><span>Review / Moves</span><span>PGN · FEN</span></div><div class="moves"><span class="number">1.</span><span class="move">e4</span><span class="move">e5</span><span class="number">2.</span><span class="move selected">Nf3</span></div></div></div><div class="footer"><span>Play / Review</span><span>03 / 04</span></div>''', '''
tl.fromTo("#review-a",{x:22,opacity:0},{x:0,opacity:1,duration:.35,ease:"power3.out"},0);
tl.fromTo("#review-b",{x:22,opacity:0},{x:0,opacity:1,duration:.35,ease:"power3.out"},.5);
tl.fromTo("#review-c",{x:22,opacity:0},{x:0,opacity:1,duration:.35,ease:"power3.out"},1);
''')

scene("outro", top + '''<div id="outro-copy" style="position:absolute;left:194px;top:306px;width:1532px"><div class="label acid" style="margin-bottom:35px">Your next move starts here.</div><h1 style="font-size:174px;letter-spacing:-11px">ROOK<span class="acid">AXIS</span></h1><p style="font-family:Instrument,serif;font-style:italic;font-size:68px;margin-top:12px">A clearer view of chess.</p><div style="display:flex;align-items:center;gap:34px;margin-top:64px"><div style="background:#c3f952;color:#121311;font-size:30px;font-weight:650;padding:24px 30px">Open the chess workspace ↗</div><div style="font-size:29px;color:#b1b3ad">delowarhossain-dev.github.io<br>/ROOKAXIS-/play/</div></div></div><div class="footer"><span>Play · Practice · Review</span><span>04 / 04</span></div>''', '''
tl.fromTo("#outro-copy",{y:24,opacity:0},{y:0,opacity:1,duration:.5,ease:"power3.out"},0);
''')

variables = [
    {"id": "ground", "type": "color", "label": "Background", "default": "#0b0c0b"},
    {"id": "paper", "type": "color", "label": "Text", "default": "#f2f3ed"},
    {"id": "acid", "type": "color", "label": "Accent", "default": "#c3f952"},
]
hosts = "".join(f'<div id="{name}" class="clip" data-composition-id="{name}" data-composition-src="compositions/{name}.html" data-start="{start}" data-duration="{duration}" data-width="1920" data-height="1080" data-track-index="0" data-track-kind="graphics"></div>' for name, start, duration in [("hook", 0, 4), ("play", 4, 7), ("review", 11, 5), ("outro", 16, 4)])
html = f'''<!doctype html><html lang="en" data-composition-variables='{json.dumps(variables)}'><head><meta charset="utf-8"><title>ROOKAXIS — Your next move</title><meta name="viewport" content="width=1920,height=1080"><script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script><style>html,body{{margin:0;width:1920px;height:1080px;overflow:hidden;background:#0b0c0b}}#root{{position:relative;width:100%;height:100%}}.clip{{position:absolute;inset:0}}</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="20" data-width="1920" data-height="1080" data-fps="30">{hosts}</div><script>window.__timelines=window.__timelines||{{}};window.__timelines.main=gsap.timeline({{paused:true}});</script></body></html>'''
(OUT / "index.html").write_text(html, encoding="utf-8")
print("Built four source-grounded scenes, local fonts and 20-second root composition.")
