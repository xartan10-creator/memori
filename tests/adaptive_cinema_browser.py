"""Adaptive sample-film scenarios; never contacts an event backend."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import os,tempfile,json
os.chdir(Path(__file__).resolve().parents[1])
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
out=Path(tempfile.gettempdir())/'memori-adaptive';out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 for n,style in [(10,'auto'),(30,'auto'),(40,'auto'),(1000,'auto'),(40,'signature'),(10,'guest'),(40,'collage')]:
  page=b.new_page(viewport={'width':390,'height':844},device_scale_factor=1)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
  page.goto(base+f'?demo=1&album=1&cinema=1&photos={n}&finale={style}&finaleOnly=1',wait_until='domcontentloaded')
  page.wait_for_function("CINE.atlas && !$('albumBegin').disabled && (CINE.mosaic || CINE.collage)",timeout=40000)
  stats=page.evaluate("""()=>{const fin=A.scenes.find(s=>s.kind==='mosaic'),hero=A.scenes.filter(s=>s.kind==='page'&&s.items[0].type==='photo'),duration=A.scenes.reduce((a,s)=>a+s.duration,0);return {n:fin.items.length,hero:hero.length,style:fin.style,cover:fin.coverStyle,duration,notes:CINE.plan.notes.length,tapes:CINE.plan.tapes.length,assigned:fin.style==='collage'?CINE.collage.count:CINE.mosaic.reserved?.size,uniqueAssets:new Set(fin.items.map(m=>m.albumImage)).size,signature:!!A.cover?.cineSignature,atlasPixels:CINE.atlas.canvas.width*CINE.atlas.canvas.height};}""")
  assert stats['n']==n and stats['hero']==min(n,64) and stats['assigned']==n,stats
  assert stats['duration']<=540 and (n!=1000 or 300<=stats['duration']<=600),stats
  assert stats['atlasPixels']<=6500000,stats
  if n==1000:assert stats['uniqueAssets']==40,stats
  if style=='signature':assert stats['signature']
  page.click('#albumBegin');page.wait_for_function("A.scenes[A.index].kind==='mosaic' && CINE.music?.name==='final'",timeout=20000)
  page.evaluate("pauseAlbum();A.elapsed=12.8;drawAlbum();$('albumControls').classList.add('faded')")
  page.locator('#albumCanvas').screenshot(path=str(out/f'{n}-{style}.png'))
  page.evaluate("A.elapsed=16.8;drawAlbum()")
  page.locator('#albumCanvas').screenshot(path=str(out/f'{n}-{style}-names.png'))
  assert not errors,errors
  print(n,style,stats,flush=True)
  page.close()
 b.close()
print('Adaptive checks passed:',out)
