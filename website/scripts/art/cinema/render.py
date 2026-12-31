"""Deterministic local proof, master and web renderer for the film studies."""
from pathlib import Path
from urllib.parse import urlsplit, unquote
import argparse, json, os, io, time, base64, subprocess, hashlib, shutil, mimetypes, tempfile
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageStat

SRC = Path(__file__).resolve().parent
ROOT = SRC.parents[2]
OUT = ROOT/'output/cinema'
MEDIA = ROOT/'public/studio'
BEATS = json.loads((SRC/'beats.json').read_text())
FPS = 30
FFMPEG = os.environ.get('FFMPEG') or shutil.which('ffmpeg')
FFPROBE = os.environ.get('FFPROBE') or shutil.which('ffprobe')
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--film', choices=[*BEATS,'both','all'],default='all',
                    help='Select a title, all titles or the original pair (both).')
parser.add_argument('--layout', choices=['landscape','portrait','both'],default='both')
parser.add_argument('--mode',choices=['prepare','proof','poster','animatic','render','encode','verify'],default='proof')
parser.add_argument('--times',type=str)
parser.add_argument('--only-cuts',type=str,help='Comma separated, zero-based scene numbers')
parser.add_argument('--no-prepare',action='store_true')
args = parser.parse_args()

def run(cmd, **kw):
    subprocess.run([str(v) for v in cmd],check=True,cwd=ROOT,**kw)

def browser_frames(directory,w,h,callback):
    def handle(route):
        name=unquote(urlsplit(route.request.url).path).lstrip('/') or 'index.html'
        file=(directory/name).resolve()
        if file.is_file() and file.is_relative_to(directory):
            mime={'.js':'text/javascript','.woff2':'font/woff2','.glb':'model/gltf-binary',
                  '.wav':'audio/wav','.html':'text/html; charset=utf-8'}.get(file.suffix,mimetypes.guess_type(file)[0])
            route.fulfill(path=file,content_type=mime)
        else:
            route.fulfill(status=404,body='Missing local resource')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows'])
        try:
            page=browser.new_page(viewport={'width':w,'height':h})
            errors=[]
            page.on('pageerror',lambda e: (print('Page error',e),errors.append(str(e))))
            def console(message):
                if message.type=='error':
                    print(message.text[:1200])
                    errors.append(message.text[:1200])
            page.on('console',console)
            page.route('**/*',handle)
            page.goto('http://cinema.test/')
            page.wait_for_function('window.__filmReady===true',timeout=60000)
            def still(t):
                if errors:raise RuntimeError('; '.join(errors))
                return base64.b64decode(page.evaluate('t=>window.still(t)',t))
            callback(still)
            if errors:raise RuntimeError('; '.join(errors))
        finally:
            browser.close()

def contact(frames,path,phone):
    tw,th=(266,333) if phone else (426,240)
    gap=4
    columns=min(len(frames),5 if phone else 4)
    rows=(len(frames)+columns-1)//columns
    sheet=Image.new('RGB',((tw+gap)*columns,(th+gap+18)*rows),'#252624')
    draw=ImageDraw.Draw(sheet)
    for i,(at,data) in enumerate(frames):
        image=Image.open(io.BytesIO(data))
        x=(i%columns)*(tw+gap)
        y=(i//columns)*(th+gap+18)
        sheet.paste(image.resize((tw,th),Image.Resampling.LANCZOS),(x,y))
        draw.text((x+5,y+th+1),f'{at:.2f}',fill='#e3f6b4')
    sheet.save(path,quality=93)

def probe(path,seconds,w,h):
    meta=json.loads(subprocess.check_output([FFPROBE,'-v','error','-show_streams','-show_format','-of','json',str(path)]))
    video=next(v for v in meta['streams'] if v['codec_type']=='video')
    audio=next(v for v in meta['streams'] if v['codec_type']=='audio')
    assert video['codec_name']=='h264' and video['pix_fmt']=='yuv420p'
    assert video['width']==w and video['height']==h
    assert int(video['nb_frames'])==seconds*FPS
    assert abs(float(meta['format']['duration'])-seconds)<.05
    assert audio['codec_name']=='aac' and audio['channels']==2 and audio['sample_rate']=='48000'
    header=path.open('rb').read(400000)
    assert 0 < header.index(b'moov') < header.index(b'mdat')
    print(path.name,w,h,video['nb_frames'],'frames',round(path.stat().st_size/1e6,2),'MB',audio['codec_name'],hashlib.sha256(path.read_bytes()).hexdigest()[:20])

def film(slug,phone):
    short=slug=='fourth'
    w,h=(960,1200) if phone else (1920,1080)
    suffix='-portrait' if phone else ''
    name=slug+suffix
    path=OUT/(('master' if slug=='queen' else slug)+suffix)
    cuts=BEATS[slug]['cuts']
    seconds=BEATS[slug]['duration']
    output=MEDIA/(name+'.mp4')
    if args.mode=='verify':
        return probe(output,seconds,w,h)
    if not args.no_prepare:
        cmd=['node','--import','tsx',SRC/'prepare.mjs']
        if slug!='queen':cmd+=['--'+slug]
        if phone:cmd+=['--portrait']
        run(cmd)
    # Rebuild after an edit instead of silently reusing a stale shot.
    digest = hashlib.sha256()
    info=json.loads((path/'score.js').read_text(encoding='utf8').removeprefix('export default ').strip().rstrip(';'))
    assert info['slug']==slug and info['schedule']==BEATS[slug]
    for item in sorted([*path.glob('*.js'), *path.glob('*.woff2'), path/'index.html',
                        *path.glob('studio/*'), *path.glob('three/**/*.js'), *path.glob('captures/*.png')]):
        digest.update(item.read_bytes())
    digest.update(Path(__file__).read_text().split('    def stream(still):')[-1].encode())
    chunks=OUT/'takes'/name/digest.hexdigest()[:12]
    print('Shots', chunks)
    chunks.mkdir(parents=True,exist_ok=True)
    if args.mode=='prepare':return
    started=time.monotonic()
    def proof(still):
        times=[2.46,4.98,6.77,9.5,12.41,15.26,17.05,19.7,22.73,24.11,26.71,31.3,34.39,38.98,41.0,42.81,44.92,46.7,48.88,51.71,54.33,57.15,60.56,63.4,67.2,71.2,74.55,77.23,81.63] if not short else [1.87,4.92,6.73,8.42,11.66,14.87,17.55,19.02,20.83,23.47,26.28]
        times=BEATS[slug].get('proof',times)
        if args.times:times=[float(x) for x in args.times.split(',')]
        frames=[]
        dest=OUT/'frames'/name
        dest.mkdir(parents=True,exist_ok=True)
        for at in times:
            data=still(at)
            frames.append((at,data))
            (dest/f'{at:05.2f}.jpg').write_bytes(data)
        contact(frames,OUT/(name+'-proof.jpg'),phone)
        print(name,len(frames),'proofs',round(time.monotonic()-started,1),'s')
    def poster(still):
        at=float(args.times) if args.times else BEATS[slug].get('poster',2.29 if short else 2.46)
        photo=Image.open(io.BytesIO(still(at)))
        photo.save(MEDIA/(name+'.webp'),quality=91,method=6)
    def encode():
        parts=[chunks/f'{i:02d}.mp4' for i in range(len(cuts)-1)]
        assert all(v.exists() for v in parts), 'Incomplete shot list'
        playlist=chunks/'reel.txt'
        playlist.write_text(''.join("file '"+part.name+"'\n" for part in parts))
        dest=OUT/(name+'.mp4')
        run([FFMPEG,'-nostdin','-y','-v','error','-f','concat','-safe','0','-i',playlist,'-i',OUT/(slug+'.wav'),'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','160k','-ar','48000','-movflags','+faststart','-metadata','title=Rookaxis · '+info['title'],'-t',seconds,dest])
        probe(dest,seconds,w,h)
        # A preview may be serving the previous film. Stage a complete copy
        # on this volume and switch it into place without truncating the live MP4.
        with tempfile.NamedTemporaryFile(dir=OUT, suffix='.mp4', delete=False) as tmp:
            staged = Path(tmp.name)
        try:
            shutil.copyfile(dest, staged)
            staged.replace(output)
        finally:
            staged.unlink(missing_ok=True)
    def stream(still):
        proof_mode=args.mode=='animatic'
        if proof_mode:scenes=[(-1,0,seconds)]
        else:scenes=[(i,a,b) for i,(a,b) in enumerate(zip(cuts,cuts[1:]))]
        for i,a,b in scenes:
            if args.only_cuts and str(i) not in args.only_cuts.split(','):continue
            final=chunks/f'{i:02d}.mp4' if not proof_mode else OUT/(name+'-animatic.mp4')
            temporary=chunks/'partial.mp4'
            if not proof_mode and not args.only_cuts and final.exists():
                print('Reuse',name,i)
                continue
            rate=3 if proof_mode else FPS
            cmd=[FFMPEG,'-nostdin','-y','-v','error','-framerate',str(rate),'-f','image2pipe','-vcodec','mjpeg','-threads','2','-i','-']
            if proof_mode:cmd+=['-i',str(OUT/(slug+'.wav')),'-c:a','aac']
            scale='scale=' + ('-2:540' if proof_mode else 'iw:ih')
            cmd+=['-vf',scale+':in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709']
            if not proof_mode:
                cmd+=['-maxrate','3150k' if phone else '4450k','-bufsize','5600k' if phone else '7900k']
            cmd+=['-c:v','libx264','-preset','fast','-threads','3','-pix_fmt','yuv420p','-crf','20' if not proof_mode else '23','-g',str(2*rate),'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',str(temporary)]
            before=time.monotonic()
            start,end=round(a*rate),round(b*rate)
            print(name,i,'frames',start,end,flush=True)
            proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
            try:
                for index in range(start,end):
                    data=still(max(a,index/rate))
                    if index==start or index%rate==0:
                        im=Image.open(io.BytesIO(data)).resize((160,90))
                        if ImageStat.Stat(im.convert('L')).stddev[0]<2:
                            # Only the acid wipes may deliberately fill the frame.
                            on_cut=any(abs(index/rate-cut)<.08 for cut in BEATS[slug]['paper'])
                            green=all(abs(a-b)<16 for a,b in zip(ImageStat.Stat(im).mean,(195,249,82)))
                            if not (on_cut and green):raise RuntimeError(f'Empty frame {index}, RGB {ImageStat.Stat(im).mean}')
                    proc.stdin.write(data)
                    if index%120==119:print(name,index+1,'at',round(time.monotonic()-started,1),'s',flush=True)
                proc.stdin.close()
                if proc.wait()!=0:raise RuntimeError('Encode failed')
                temporary.replace(final)
            finally:
                if proc.poll() is None:proc.kill();proc.wait()
            print(name,i,'done',round(time.monotonic()-before,1),'s',final.stat().st_size,'bytes',flush=True)
    if args.mode=='encode':return encode()
    browser_frames(path,w,h,proof if args.mode=='proof' else poster if args.mode=='poster' else stream)
    if args.mode=='render' and not args.only_cuts:encode()

for film_id in (list(BEATS) if args.film=='all' else ['fourth','queen'] if args.film=='both' else [args.film]):
    for layout in (['landscape','portrait'] if args.layout=='both' else [args.layout]):
        film(film_id,layout=='portrait')
