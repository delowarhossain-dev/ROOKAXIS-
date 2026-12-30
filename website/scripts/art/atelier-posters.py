"""Render transparent fallback stills from the live hero scene (website only)."""
from pathlib import Path
from urllib.parse import urlsplit
import base64
import io
import subprocess
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
MEDIA = ROOT / "public" / "studio"
transpile = """const fs=require('node:fs'),ts=require('typescript');
let src=fs.readFileSync(process.argv[1],'utf8')
.replace('import { withBasePath } from "./config";','const withBasePath=x=>x;')
.replace('from "./sculpture"','from "./sculpture.js"');
console.log(ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText);"""
modules = {name + ".js": subprocess.check_output(["node", "-e", transpile, "lib/" + name + ".ts"], cwd=ROOT) for name in ("atelier", "sculpture")}
html = """<!doctype html><style>html,body{margin:0;background:transparent}canvas{display:block;width:1120px;height:1120px}</style>
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<canvas width="1120" height="1120"></canvas><script type="module">
import {createAtelier} from '/atelier.js';
window.make=async name=>{if(window.view)window.view.dispose();window.view=await createAtelier(document.querySelector('canvas'),name);
window.view.render({turn:0,x:0,y:0,sweep:1});return document.querySelector('canvas').toDataURL('image/png');};
</script>"""

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True, args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width":1120,"height":1120}, device_scale_factor=1)
    def route(req):
        name=urlsplit(req.request.url).path.lstrip('/')
        if not name:return req.fulfill(body=html,content_type="text/html")
        if name in modules:return req.fulfill(body=modules[name],content_type="text/javascript")
        if name.startswith('three/') and '..' not in name:return req.fulfill(path=ROOT/'node_modules'/name,content_type="text/javascript")
        if name.startswith('studio/') and '..' not in name:return req.fulfill(path=ROOT/'public'/name)
        return req.fulfill(status=404)
    page.route('**/*',route)
    page.on('pageerror',lambda err:print('ERROR',err,flush=True))
    page.goto('http://atelier.local/')
    page.wait_for_function('typeof window.make === "function"')
    for piece in ('knight','king','rook'):
        data=page.evaluate('(name)=>window.make(name)',piece)
        image=Image.open(io.BytesIO(base64.b64decode(data.split(',')[1])))
        target=MEDIA/('atelier-'+piece+'.webp')
        image.save(target,quality=89,method=6)
        print(target.name,image.size,target.stat().st_size,flush=True)
    browser.close()
