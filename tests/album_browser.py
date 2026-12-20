"""Cinematic sample album; all images and audio are synthetic demo assets."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import os, tempfile
os.chdir(Path(__file__).resolve().parents[1])
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
out=Path(tempfile.gettempdir())/'memori-album-test';out.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    for width,height in [(390,844),(1280,720)]:
        page=browser.new_page(viewport={'width':width,'height':height},device_scale_factor=1)
        errors=[];network=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda r:network.append(r.url))
        page.route('https://fonts.googleapis.com/**',lambda r:r.abort())
        page.goto(base+'?demo=1&album=1')
        page.wait_for_function("document.body.classList.contains('inAlbum') && !$('albumBegin').disabled")
        assert page.evaluate("A.scenes.map(s=>s.kind)") == ['opening','page','page','page','tape','page','page','ending']
        assert page.evaluate("A.scenes.flatMap(s=>s.items||[]).filter(m=>m.type==='photo').every(m=>m.albumImage && m.albumImage.width>0)")
        assert not any('supabase.co' in url for url in network),network
        page.screenshot(path=str(out/f'{width}-entry.png'))
        page.click('#albumBegin');page.wait_for_timeout(150);page.evaluate("pauseAlbum()")
        for i,kind in enumerate(['opening','page','page','page','tape','page','page','ending']):
            page.evaluate("(i)=>{goAlbum(i);A.elapsed=2;drawAlbum();$('albumControls').classList.add('faded')}",i)
            page.locator('#albumCanvas').screenshot(path=str(out/f'{width}-{i}-{kind}.png'))
        # Isolate layouts containing only a single note, photo or tape.
        page.evaluate("""()=>{const data=[{type:'note',guest:'Test',data:'Many happy memories '.repeat(25)}];A.scenes=makeAlbumScenes(data);goAlbum(1);A.elapsed=2;drawAlbum()}""")
        assert page.evaluate("A.scenes.length===3 && A.scenes[1].items.length===1")
        page.locator('#albumCanvas').screenshot(path=str(out/f'{width}-long-note.png'))
        assert not errors,errors
        page.close()
    browser.close()
print(f'Memori cinematic album preview passed: {out}')
