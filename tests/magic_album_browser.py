"""Sample-only magical album: physical book, guest grouping, photo-tile mosaic and responsive playback."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import os,tempfile,time
os.chdir(Path(__file__).resolve().parents[1])
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
out=Path(tempfile.gettempdir())/'memori-magic';out.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    for width,height in [(390,844),(1280,720)]:
        page=browser.new_page(viewport={'width':width,'height':height},device_scale_factor=1)
        errors=[];net=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:net.append(r.url))
        page.route('https://fonts.googleapis.com/**',lambda r:r.abort())
        page.goto(base+'?demo=1&album=1&magic=1')
        page.wait_for_function("document.body.classList.contains('magic-album') && !$('albumBegin').disabled")
        assert page.evaluate("A.scenes.some(s=>s.mode==='living') && A.scenes.some(s=>s.mode==='moment') && A.scenes.some(s=>s.kind==='mosaic')")
        assert page.evaluate("A.scenes.flatMap(s=>s.items||[]).filter(m=>m.type==='photo').every(m=>m.albumImage && m.albumImage.width>0)")
        assert not any('supabase.co' in url for url in net),net
        page.screenshot(path=str(out/f'{width}-entry.png'))
        page.click('#albumBegin');page.wait_for_timeout(200);page.evaluate("pauseAlbum();$('albumControls').classList.add('faded')")
        scenarios=[('opening',0,1.8),('opening-turn',0,4.1),('photo-develop',1,.8),('photo-page',1,3.1),('page-turn',2,.75),('living',None,3.1),('living-note',None,5.7),('letter',None,3.1),('moment',None,3.7),('mosaic-close',None,1.8),('mosaic-reveal',None,8),('ending',None,5.5)]
        for label,i,t in scenarios:
            if i is None:
                modes={'living':'living','living-note':'living','letter':'letter','moment':'moment','mosaic-close':'mosaic','mosaic-reveal':'mosaic','ending':'ending'}
                i=page.evaluate("(mode)=>A.scenes.findIndex(s=>s.mode===mode||s.kind===mode)",modes[label])
            page.evaluate("([i,t])=>{goAlbum(i);A.elapsed=t;drawAlbum();$('albumControls').classList.add('faded')}",[i,t])
            page.locator('#albumCanvas').screenshot(path=str(out/f'{width}-{label}.png'))
        assert page.evaluate("MAGIC.mosaic && MAGIC.mosaic.unique>=8 && MAGIC.mosaic.canvas.width>500")
        # Grouping is keyed by stable identity, not guest name. No contribution lost in ordinary scenes.
        assert page.evaluate("""()=>{let source=magicSamples();let scenes=makeMagicScenes(source);let used=scenes.filter(s=>s.kind!=='mosaic').flatMap(s=>s.items||[]);return source.every(m=>used.filter(a=>a===m).length===1)&&makeMagicScenes([{type:'tape',guest:'X',duration:4}]).every(s=>s.kind!=='mosaic')&&makeMagicScenes([]).some(s=>s.kind==='empty')}""")
        # Actual audio decoding and playback starts on the living page.
        page.evaluate("goAlbum(A.scenes.findIndex(s=>s.mode==='living'));resumeAlbum()")
        page.wait_for_function("A.voiceSource && A.scenes[A.index].items[0].albumAudio",timeout=10000)
        page.wait_for_timeout(350);assert page.evaluate("A.playing && A.ctx.state==='running'");page.evaluate("pauseAlbum()")
        # Fonts and translation layout, all four locale choices.
        for lang in ['sq','mk','tr','en']:
            page.evaluate("(l)=>{$('lang').value=l;goAlbum(A.scenes.length-1);A.elapsed=5;drawAlbum()}",lang)
            assert page.evaluate("!!magicWords().end2")
        assert not errors,errors
        page.close()
    browser.close()
print(f'Magical album browser tests passed: {out}')
