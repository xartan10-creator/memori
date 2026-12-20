"""Continuous cinema preview. No network writes or real event data."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import os,tempfile,json
os.chdir(Path(__file__).resolve().parents[1])
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet);Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
out=Path(tempfile.gettempdir())/'memori-cinema';out.mkdir(exist_ok=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 for width,height in [(390,844),(1280,720)]:
  page=browser.new_page(viewport={'width':width,'height':height},device_scale_factor=1)
  errors=[];net=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:net.append(r.url))
  page.route('https://fonts.googleapis.com/**',lambda r:r.abort())
  page.goto(base+'?demo=1&album=1&cinema=1')
  page.wait_for_function("document.body.classList.contains('cinema-album') && CINE.table && CINE.tapeTexture && !$('albumBegin').disabled",timeout=20000)
  assert page.evaluate("A.cover && A.scenes.some(s=>s.mode==='living') && A.scenes.some(s=>s.mode==='moment') && A.scenes.some(s=>s.kind==='mosaic')")
  assert page.evaluate("A.scenes.flatMap(s=>s.items||[]).filter(m=>m.type==='photo').every(m=>m.albumImage && m.albumImage.width>0)")
  assert not any('supabase.co' in url for url in net),net
  page.screenshot(path=str(out/f'{width}-entry.png'))
  page.click('#albumBegin');page.wait_for_function("CINE.music?.name==='body'",timeout=15000)
  page.evaluate("pauseAlbum();$('albumControls').classList.add('faded')")
  for label,mode,t in [('opening','opening',2),('photo','photos',4.6),('travel','second',1.2),('living','living',4),('living-end','living',8.8),('letter','letter',5),('moment','moment',6),('overview','mosaic',2.9),('match','mosaic',5.3),('close','mosaic',6.4),('tiles','mosaic',8.7),('resolution','mosaic',10.5),('portrait','mosaic',12.8),('names','mosaic',16.8),('message','ending',5.7),('wordmark','ending',9.1)]:
   i=page.evaluate("(mode)=>mode==='second'?2:A.scenes.findIndex(s=>s.mode===mode||s.kind===mode)",mode)
   page.evaluate("([i,t])=>{goAlbum(i);A.elapsed=t;drawAlbum();$('albumControls').classList.add('faded')}",[i,t])
   page.locator('#albumCanvas').screenshot(path=str(out/f'{width}-{label}.png'))
  # Inspect every photo group, not just the first. The layouts must vary, preserve aspect
  # ratios, and avoid a fixed hero-and-two-thumbnails hierarchy.
  group_info=page.evaluate("""()=>{const l=cineLayout($('albumCanvas').width,$('albumCanvas').height);return l.groups.filter(g=>g.members.length>1&&g.members.every(o=>o.m.type==='photo')).map(g=>({i:g.i,n:g.members.length,areaRatio:Math.max(...g.members.map(o=>o.w*o.h))/Math.min(...g.members.map(o=>o.w*o.h)),angles:g.members.map(o=>o.rotation),members:g.members.map(o=>[o.x,o.y,o.w,o.h])}));}""")
  assert len(group_info)>=3,group_info
  assert all(g['areaRatio']<3.2 for g in group_info if g['n']==3),group_info
  for k,group in enumerate(group_info):
   page.evaluate("(i)=>{goAlbum(i);A.elapsed=4.8;drawAlbum();$('albumControls').classList.add('faded')}",group['i'])
   page.locator('#albumCanvas').screenshot(path=str(out/f'{width}-pile-{k}.png'))
  print('Photo piles',[(g['i'],round(g['areaRatio'],2)) for g in group_info],flush=True)
  stats=page.evaluate("({ok:CINE.mosaic.ok,n:CINE.mosaic.unique,expected:A.scenes.find(s=>s.kind==='mosaic').items.length,rms:CINE.mosaic.rms})")
  assert stats['ok'] and stats['n']==stats['expected'],stats
  assert page.evaluate("""()=>{const l=cineLayout($('albumCanvas').width,$('albumCanvas').height),m=CINE.mosaic,a=cineRevealAnchor(l,m);return l.objects.some(o=>Math.abs(o.rotation)>.12)&&a&&m.reserved.get(a.o.m)===a.i&&cineRevealLens(m,390,844,5.08,a).zoom>20&&cineRevealLens(m,390,844,11.4,a).zoom===1;}""")

  # Final detail must stay close to the high-resolution reference, not the coarse mosaic.
  sharp=page.evaluate("""()=>{const m=CINE.mosaic,c=magicCanvas(360,480),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(A.cover,0,0,c.width,c.height);const a=g.getImageData(0,0,c.width,c.height).data;g.drawImage(m.detail,0,0,c.width,c.height);const b=g.getImageData(0,0,c.width,c.height).data;let sum=0;for(let i=0;i<a.length;i+=4)for(let j=0;j<3;j++)sum+=Math.abs(a[i+j]-b[i+j]);return {cols:m.cols,rows:m.rows,mae:sum/(c.width*c.height*3),width:m.detail.width,height:m.detail.height};}""")
  assert sharp['cols']>=60 and sharp['width']>=1200 and sharp['mae']<8,sharp
  print('Clear mosaic',sharp,flush=True)

  assert page.evaluate("""()=>{const l=cineLayout($('albumCanvas').width,$('albumCanvas').height);return l.groups.slice(1).every((q,i)=>{const p=l.groups[i];const a=cineCamera(l,p.i,A.scenes[p.i].duration),b=cineCamera(l,q.i,0);return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.000001;})}""")
  assert page.evaluate("""()=>{const source=magicSamples(),scenes=makeCinemaScenes(source),used=scenes.filter(s=>s.kind!=='mosaic').flatMap(s=>s.items||[]);return source.every(m=>used.filter(a=>a===m).length===1)&&makeCinemaScenes([]).some(s=>s.kind==='empty')&&makeCinemaScenes([{type:'photo',data:'x'}]).some(s=>s.mode==='keepsake')}""")
  page.evaluate("goAlbum(A.scenes.findIndex(s=>s.mode==='living'));resumeAlbum()")
  page.wait_for_function("A.voiceSource && A.scenes[A.index].items[0].albumAudio && CINE.music?.name==='body'",timeout=15000)
  page.wait_for_timeout(350);page.evaluate("pauseAlbum();goAlbum(A.scenes.findIndex(s=>s.kind==='mosaic'));A.elapsed=10;resumeAlbum()")
  page.wait_for_function("CINE.music?.name==='final'",timeout=15000)
  page.evaluate("pauseAlbum()")
  for lang in ['sq','mk','tr','en']:
   page.evaluate("(l)=>{$('lang').value=l;goAlbum(A.scenes.length-1);A.elapsed=5.6;drawAlbum()}",lang)
   assert page.evaluate("cineWords().ending.length===4")
  assert not errors,errors
  print(width,height,stats,flush=True)
  page.close()
 browser.close()
print('Memori continuous cinema tests passed:',out)
