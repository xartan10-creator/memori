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
  page=browser.new_page(viewport={'width':width,'height':height},device_scale_factor=2 if width==390 else 1)
  errors=[];net=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:net.append(r.url))
  page.route('https://fonts.googleapis.com/**',lambda r:r.abort())
  page.goto(base+'?demo=1&album=1&cinema=1')
  page.wait_for_function("document.body.classList.contains('cinema-album') && CINE.table && CINE.tapeTexture && CINE.atlas && !$('albumBegin').disabled",timeout=20000)
  assert page.evaluate("A.cover && A.scenes.some(s=>s.mode==='living') && A.scenes.some(s=>s.mode==='moment') && A.scenes.some(s=>s.kind==='mosaic')")
  assert page.evaluate("A.scenes.flatMap(s=>s.items||[]).filter(m=>m.type==='photo').every(m=>m.albumImage && m.albumImage.width>0)")
  assert not any('supabase.co' in url for url in net),net
  assert page.evaluate("""()=>{const c=$('albumCanvas'),a=CINE.atlas;return a.canvas.width*a.canvas.height<=6500000 && (c.width*c.height<800000 || innerWidth>=600)}""")
  assert page.evaluate("""()=>{const l=CINE.layout,photos=A.scenes.filter(s=>s.kind==='page'&&s.items?.[0]?.type==='photo');return photos.length===40&&photos.every(s=>s.items.length===1)&&l.groups.filter(q=>q.members[0].m.type==='photo').every(q=>{const o=q.members[0],cam=cineCamera(l,q.i,A.scenes[q.i].duration*.86),p=cineProject(o,cam,l.vw,l.vh),b=cineBounds([o]);return Math.abs(cam.x-o.x)*cam.z/l.vw<.08&&Math.abs(cam.y-o.y)*cam.z/l.vh<.12&&(b.r-b.l)*cam.z<l.vw*.90&&(b.b-b.t)*cam.z<l.vh*.90&&Math.max(p.w/l.vw,p.h/l.vh)>.45})}""")
  page.screenshot(path=str(out/f'{width}-entry.png'))
  page.click('#albumBegin');page.wait_for_function("CINE.music?.name==='body'",timeout=15000)
  page.evaluate("pauseAlbum();$('albumControls').classList.add('faded')")
  for label,mode,t in [('opening','opening',2),('photo','photos',4.6),('travel','second',1.2),('living','living',4),('living-end','living',8.8),('letter','letter',5),('moment','moment',6),('overview','mosaic',2.9),('match','mosaic',5.3),('close','mosaic',6.4),('tiles','mosaic',8.7),('resolution','mosaic',10.5),('portrait','mosaic',12.8),('names','mosaic',16.8),('message','ending',5.7),('wordmark','ending',9.1)]:
   i=page.evaluate("(mode)=>mode==='second'?2:A.scenes.findIndex(s=>s.mode===mode||s.kind===mode)",mode)
   page.evaluate("([i,t])=>{goAlbum(i);A.elapsed=t;drawAlbum();$('albumControls').classList.add('faded')}",[i,t])
   page.locator('#albumCanvas').screenshot(path=str(out/f'{width}-{label}.png'))
  # All memories share a single persistent layout; sample the fraction
  # of each framing covered by photo / letter / tape print rectangles.
  density=page.evaluate("""()=>{const l=cineLayout($('albumCanvas').width,$('albumCanvas').height);
  const coverage=(cam)=>{let n=0;for(let i=0;i<24;i++)for(let j=0;j<30;j++){
    const x=cam.x+((i+.5)/24-.5)*l.vw/cam.z,y=cam.y+((j+.5)/30-.5)*l.vh/cam.z;
    if(l.objects.some(o=>{const dx=x-o.x,dy=y-o.y,c=Math.cos(o.rotation),s=Math.sin(o.rotation);return Math.abs(dx*c+dy*s)<o.w/2&&Math.abs(-dx*s+dy*c)<o.h/2}))n++}
    return n/(24*30)};
  const shots=l.groups.flatMap(g=>[coverage(cineCamera(l,g.i,A.scenes[g.i].duration*.45)),coverage(cineCamera(l,g.i,A.scenes[g.i].duration*.8))]);
  return {count:l.objects.length,photos:l.objects.filter(o=>o.m.type==='photo').length,notes:l.objects.filter(o=>o.m.type==='note').length,tapes:l.objects.filter(o=>o.m.type==='tape').length,avg:shots.reduce((s,x)=>s+x,0)/shots.length,min:Math.min(...shots)};}""")
  assert (density['count'],density['photos'],density['notes'],density['tapes'])==(53,40,10,3),density
  assert density['avg']>.65 and density['min']>.35,density
  print('Table density',density,flush=True)
  builds=page.evaluate("CINE.atlasBuilds")
  for k,i in enumerate(page.evaluate("cineLayout($('albumCanvas').width,$('albumCanvas').height).groups.filter((g,i)=>i%4===0||g.mode==='living').map(g=>g.i)")):
   page.evaluate("(i)=>{goAlbum(i);A.elapsed=A.scenes[i].duration*.65;drawAlbum();$('albumControls').classList.add('faded')}",i)
   page.locator('#albumCanvas').screenshot(path=str(out/f'{width}-dense-{k}.png'))
  assert page.evaluate("CINE.atlasBuilds")==builds,"Static table was rebuilt during normal playback"
  stats=page.evaluate("({ok:CINE.mosaic.ok,n:CINE.mosaic.unique,expected:A.scenes.find(s=>s.kind==='mosaic').items.length,rms:CINE.mosaic.rms})")
  assert stats['ok'] and stats['n']==stats['expected'],stats
  assert page.evaluate("""()=>{const l=cineLayout($('albumCanvas').width,$('albumCanvas').height),m=CINE.mosaic,a=cineRevealAnchor(l,m);return l.objects.some(o=>Math.abs(o.rotation)>.12)&&a&&m.reserved.get(a.o.m)===a.i&&cineRevealLens(m,390,844,5.08,a).zoom>20&&cineRevealLens(m,390,844,11.4,a).zoom===1;}""")

  # Final detail must stay close to the high-resolution reference, not the coarse mosaic.
  sharp=page.evaluate("""()=>{const m=CINE.mosaic,c=magicCanvas(360,480),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(A.cover,0,0,c.width,c.height);const a=g.getImageData(0,0,c.width,c.height).data;g.drawImage(m.detail,0,0,c.width,c.height);const b=g.getImageData(0,0,c.width,c.height).data;let sum=0;for(let i=0;i<a.length;i+=4)for(let j=0;j<3;j++)sum+=Math.abs(a[i+j]-b[i+j]);return {cols:m.cols,rows:m.rows,mae:sum/(c.width*c.height*3),width:m.detail.width,height:m.detail.height};}""")
  assert sharp['cols']>=60 and sharp['width']>=1200 and sharp['mae']<8,sharp
  print('Clear mosaic',sharp,flush=True)

  assert page.evaluate("""()=>{const l=cineLayout($('albumCanvas').width,$('albumCanvas').height);return l.groups.slice(1).every((q,i)=>{const p=l.groups[i];const a=cineCamera(l,p.i,A.scenes[p.i].duration),b=cineCamera(l,q.i,0);return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.000001;})}""")
  assert page.evaluate("""()=>{const source=cineSamples(),scenes=makeCinemaScenes(source),used=scenes.filter(s=>s.kind!=='mosaic').flatMap(s=>s.items||[]);return source.every(m=>used.filter(a=>a===m).length===1)&&makeCinemaScenes([]).some(s=>s.kind==='empty')&&makeCinemaScenes([{type:'photo',data:'x'}]).some(s=>s.mode==='keepsake')}""")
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
