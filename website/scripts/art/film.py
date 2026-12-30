"""Offline renderer for the Rookaxis film. Uses the site's own models, shader and fonts.
Run from website/ after npm ci, with Python, NumPy, Pillow, Playwright, Chrome
and ffmpeg on PATH (or the FFMPEG environment variable). --proof makes stills.
"""
import sys, os, wave, shutil, subprocess, base64, time, json, io
from pathlib import Path
from urllib.parse import urlsplit
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output' / 'film'
MEDIA = ROOT / 'public' / 'studio'
OUT.mkdir(parents=True, exist_ok=True)
FPS, DURATION, RATE = 24, 22, 48000
WIDTH = 1600
HEIGHT = WIDTH * 9 // 16
proof = '--proof' in sys.argv
portrait = '--portrait' in sys.argv
if portrait: WIDTH, HEIGHT = 720, 900
variant = 'portrait' if portrait else 'landscape'

def audio():
    # Designed from filtered noise impulses and damped resonances, without samples.
    rng = np.random.default_rng(8621)
    mix = np.zeros((RATE*DURATION,2))
    def add(at, content, pan=0):
        start = max(0,round(at * RATE))
        end = min(len(mix),start+len(content))
        if start>=end:return
        mix[start:end] += content[:end-start,None]*np.sqrt([1-pan,1+pan])
    def hiss(t, width):
        data = rng.standard_normal(len(t))
        weights = np.hanning(width)
        weights /= np.sqrt((weights**2).sum())
        return np.convolve(data,weights,mode='same')
    def thud(at, freq, vol, pan):
        t=np.arange(int(RATE*.88))/RATE
        content=0
        for f,weight,decay in [(1,.63,35),(2.13,.42,48),(4.73,.17,64),(7.41,.07,98)]:
            content+=weight*np.sin(np.pi*2*freq*f*t*(1-.08*np.minimum(1,t*21)))*np.exp(-t*decay)
        content+=hiss(t,10)*np.exp(-t*153)*.54
        content+=hiss(t,56)*np.exp(-t*65)*.17
        content*=vol*np.minimum(t*2800,1)
        add(at,content,pan)
        for i in range(1,8):
            add(at+.041*i,content*(.29/i**1.33),-pan if i%2 else pan)
    def passby(at, duration, level, sign):
        t=np.arange(int(RATE*duration))/RATE
        x=t/duration
        amp=np.maximum(0,np.sin(np.pi*x**1.35))**2.9*level
        wave=amp*(hiss(t,145)*.42+hiss(t,49)*.13+hiss(t,8)*.015)
        add(at,wave*(1-x),-sign*.72)
        add(at+.016,wave*x,sign*.72)
    def drop(at,vol):
        t=np.arange(RATE*2)/RATE
        add(at,vol*(np.sin(np.pi*2*(42*t+4.5*(1-np.exp(-33*t))))*.66+hiss(t,306)*.18)*np.exp(-t*3.5)*np.minimum(t*64,1))
    for at,d,v,s in [(.03,3,.18,1),(2.2,1.2,.21,-1),(4.9,.72,.19,1),(6.41,.97,.19,-1),(8,.77,.21,-1),(9.43,1.3,.23,1),(11.38,.91,.14,1),(13.21,1.1,.25,-1),(15.37,.71,.11,1),(17.35,1.45,.22,1),(18.33,2.75,.09,-1)]:
        passby(at,d,v,s)
    for at,v in [(.06,.55),(3.0,.37),(7,.28),(10.4,.33),(12.17,.49),(14,.32),(18.3,.55)]:drop(at,v)
    for at,f,v,p in [(1.05,212,.27,-.24),(3.24,293,.29,.31),(5.57,349,.7,.34),(8.62,224,.68,.33),(8.69,471,.56,.24),(12.17,303,.93,.25),(14.22,437,.27,-.22),(16.23,359,.25,-.18),(18.56,213,.49,.05)]:
        thud(at,f,v,p)
    mix=np.tanh(mix*1.56)
    mix*=.84/np.max(np.abs(mix))
    with wave.open(str(OUT/f'foley-{variant}.wav'),'wb') as file:
        file.setparams((2,2,RATE,0,'NONE',''))
        file.writeframes((mix*32767).astype('<i2').tobytes())

def render():
    # Use an isolated in-memory origin. There is no web service or external fetch.
    base='http://studio.local/'
    bootstrap=(ROOT/'scripts/art/studio.html').read_text(encoding='utf-8').replace('width="1600" height="900"',f'width="{WIDTH}" height="{HEIGHT}"')
    transpile="""const fs=require('node:fs'),ts=require('typescript');
    const file=fs.readFileSync('lib/sculpture.ts','utf8').replace('import { withBasePath } from "./config";','const withBasePath=x=>x;');
    console.log(ts.transpileModule(file,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText)"""
    shader=subprocess.check_output(['node','-e',transpile],cwd=ROOT)
    fonts={
        'inter.woff2':'@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2',
        'serif.woff2':'@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2',
        'geist.woff2':'@fontsource-variable/geist/files/geist-latin-wght-normal.woff2',
        'mono.woff2':'@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2'
    }
    def intercept(route):
        path=urlsplit(route.request.url).path.lstrip('/')
        if not path:return route.fulfill(body=bootstrap,content_type='text/html; charset=utf-8')
        if path=='sculpture.js':return route.fulfill(body=shader,content_type='text/javascript')
        if path in fonts:return route.fulfill(path=ROOT/'node_modules'/fonts[path],content_type='font/woff2')
        if path=='scene.js':return route.fulfill(path=ROOT/'scripts/art/scene.js',content_type='text/javascript')
        if path.startswith('three/') and path.endswith('.js') and '..' not in path:return route.fulfill(path=ROOT/'node_modules'/path,content_type='text/javascript')
        if path.startswith('studio/') and path.endswith(('.glb','.webp','.png')) and '..' not in path:return route.fulfill(path=ROOT/'public'/path)
        route.fulfill(status=404,body='Missing asset')
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--disable-background-timer-throttling'])
        page=browser.new_page(viewport={'width':WIDTH,'height':HEIGHT})
        page.on('pageerror',lambda e:print('Error',e,flush=True))
        page.on('console',lambda e:print('Studio',e.text[:300],flush=True) if e.type=='error' else None)
        page.route('**/*',intercept)
        page.goto(base)
        page.wait_for_function('typeof window.still === "function"',timeout=60000)
        def draw(t):
            return base64.b64decode(page.evaluate('(t)=>window.still(t)', t).split(',')[1])
        if not portrait:
            poster=Image.open(io.BytesIO(draw(-1)))
            poster.resize((1200,630),Image.Resampling.LANCZOS).convert('RGB').save(MEDIA/'share.jpg',quality=94,subsampling=0)
        poster=Image.open(io.BytesIO(draw(-2))).convert('RGB')
        target=MEDIA/f'film-{variant}.webp'
        for quality in (88,82,75,68):
            poster.save(target,quality=quality,method=6)
            if target.stat().st_size<=150*1024:break
        if target.stat().st_size>150*1024:raise RuntimeError('Poster exceeds 150 KiB')
        if proof:
            times=(.65,2.77,3.8,5.95,7.59,8.4,9.89,10.86,11.9,12.65,13.81,14.8,16.94,18.01,19.73,21.5)
            thumbW=240 if portrait else 448
            thumbH=300 if portrait else 252
            sheet=Image.new('RGB',(4*thumbW,4*(thumbH+2)),'#555555')
            for i,t in enumerate(times):
                frame=Image.open(io.BytesIO(draw(t)))
                frame.save(OUT/(variant+'-shot-%02d.png'%i))
                sheet.paste(frame.resize((thumbW,thumbH),Image.Resampling.LANCZOS),(i%4*thumbW,i//4*(thumbH+2)))
            sheet.save(OUT/f'contact-{variant}.jpg',quality=94)
        else:
            ffmpeg=os.environ.get('FFMPEG') or shutil.which('ffmpeg')
            if not ffmpeg:
                import imageio_ffmpeg
                ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
            audio()
            command=[ffmpeg,'-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate',str(FPS),'-i','pipe:0','-i',str(OUT/f'foley-{variant}.wav'),
              '-c:v','libx264','-preset','medium','-crf','20','-maxrate','1700k' if portrait else '2800k','-bufsize','1700k' if portrait else '2800k',
              '-pix_fmt','yuv420p','-threads','3','-g',str(FPS*2),'-c:a','aac','-b:a','128k','-ar',str(RATE),'-movflags','+faststart',
              '-metadata','title=Rookaxis — A queen for a square',str(OUT/f'film-{variant}.mp4')]
            started=time.monotonic()
            enc=subprocess.Popen(command,stdin=subprocess.PIPE)
            try:
                for i in range(DURATION*FPS):
                    enc.stdin.write(draw(i/FPS))
                    if i%FPS==0:print('Frame',i,'of',DURATION*FPS,round(time.monotonic()-started,2),'sec',flush=True)
            finally:
                enc.stdin.close()
                status=enc.wait()
            if status:raise RuntimeError('Encoder failed')
            encoded=OUT/f'film-{variant}.mp4'
            budget=(6 if portrait else 9)*1024**2
            if encoded.stat().st_size>budget:raise RuntimeError(f'{variant} film exceeds budget: {encoded.stat().st_size}')
            shutil.copyfile(encoded,MEDIA/('rookaxis-portrait.mp4' if portrait else 'rookaxis.mp4'))
            print('Encoded',variant,encoded.stat().st_size,'bytes',flush=True)
            print('Finished',round(time.monotonic()-started,1),'seconds',flush=True)
        browser.close()

if __name__=='__main__':render()
