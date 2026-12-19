"""Mock API, genuine mobile browser and IndexedDB. No real wedding records used."""
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
import os,json,time,base64,tempfile,shutil
from urllib.parse import urlparse,parse_qs
from datetime import datetime,timezone,timedelta
os.chdir(Path(__file__).resolve().parents[1]);server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler);Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}';uid='11111111-1111-4111-8111-111111111111';eid='22222222-2222-4222-8222-222222222222';code='33333333-3333-4333-8333-333333333333';gid='44444444-4444-4444-8444-444444444444'
user={'id':uid,'aud':'authenticated','role':'authenticated','created_at':'2026-01-01T00:00:00Z','is_anonymous':True,'app_metadata':{},'user_metadata':{}}
enc=lambda d:base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
jwt=enc({'alg':'HS256','typ':'JWT'})+'.'+enc({'sub':uid,'exp':int(time.time())+3600,'role':'authenticated','aud':'authenticated','is_anonymous':True})+'.test'
session={'access_token':jwt,'refresh_token':'mock-refresh','expires_in':3600,'token_type':'bearer','user':user}
event={'id':eid,'title':'Test wedding','event_type':'wedding','event_date':'2026-12-31','status':'collecting','photo_limit':6,'note_limit':2,'tape_limit':1,'tape_max_seconds':60,'appearance':{'theme':'charcoal','locale':'en'},'collection_closes_at':None,'scheduled_reveal_at':(datetime.now(timezone.utc)+timedelta(minutes=5)).isoformat()}
guest=None;ingested={};payloads={};fail_next=False;signup_count=0
def fake(route):
 global guest,fail_next,signup_count
 req=route.request; path=req.url.split('supabase.co')[1].split('?')[0]
 cors={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*'}
 if req.method=='OPTIONS':return route.fulfill(status=204,headers=cors)
 status=200
 if path=='/auth/v1/signup':signup_count+=1;result=session
 elif path=='/auth/v1/user':result=user
 elif path=='/auth/v1/token':result=session
 elif path=='/rest/v1/rpc/memori_lookup_event':result=event
 elif path=='/rest/v1/guests':
  assert parse_qs(urlparse(req.url).query)['user_id']==['eq.'+uid];result=[guest] if guest else []
 elif path=='/rest/v1/rpc/memori_join_event':
  if guest is None:guest={'id':gid,'display_name':req.post_data_json['p_display_name'],'photo_count':0,'note_count':0,'tape_count':0}
  result=gid
 elif path=='/rest/v1/contributions':
  qs=parse_qs(urlparse(req.url).query);assert qs['guest_id']==['eq.'+gid] and qs['event_id']==['eq.'+eid] and qs['kind']==['eq.photo'] and qs['status']==['eq.ready']
  result=[{'id':i,'media_key':eid+'/contributions/'+i,'created_at':'2026-12-19T12:00:00Z'} for i,k in reversed(list(ingested.items())) if k=='photo']
 elif path.startswith('/storage/v1/object/') and '/memori-media/' in path:
  photo=path.rsplit('/',1)[-1]
  if photo not in payloads:return route.fulfill(status=404,headers=cors,body='Not found')
  return route.fulfill(status=200,content_type='image/jpeg',headers=cors,body=payloads[photo])
 elif path=='/functions/v1/memori-photo':
  i=req.headers['x-memori-photo'];assert req.headers['x-memori-event']==eid
  if ingested.get(i)=='photo':del ingested[i];del payloads[i];guest['photo_count']-=1
  result={'status':'removed','cleanup':'complete'}
 elif path=='/functions/v1/memori-ingest':
  k=req.headers['x-memori-kind'];i=req.headers['x-memori-client'];payload=req.post_data_buffer
  if fail_next:fail_next=False;status=503;result={'error':'interrupted'}
  else:
   assert req.headers['x-memori-event']==eid and payload
   if k=='photo':assert payload[:2]==b'\xff\xd8' and len(payload)<=400000
   if k=='tape':assert payload[:4]==b'RIFF' and len(payload)<=1920044
   if i not in ingested:ingested[i]=k;guest[k+'_count']+=1;payloads[i]=payload
   result={'status':'ready','id':i}
 else:raise RuntimeError('Unexpected '+path)
 route.fulfill(status=status,content_type='application/json',headers=cors,body=json.dumps(result))
with sync_playwright() as p:
 profile=tempfile.mkdtemp(prefix='memori-restart-');errors=[]
 broken_storage=os.environ.get('MEMORI_TEST_STORAGE_ERROR')=='1'
 zoom=os.environ.get('MEMORI_TEST_ZOOM')=='1'
 def launch():
  context=p.chromium.launch_persistent_context(profile,executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'],viewport={'width':390,'height':844},permissions=['camera','microphone'])
  context.route('https://vyihjpcorwmglqxrevec.supabase.co/**',fake);context.route('https://fonts.googleapis.com/**',lambda route:route.abort())
  # Exercise front/back cameras with different native sensor proportions.
  context.add_init_script("""const getCamera=MediaDevices.prototype.getUserMedia;MediaDevices.prototype.getUserMedia=function(c){if(c?.video&&typeof c.video==='object'){const front=c.video.facingMode?.ideal==='user';return getCamera.call(this,{...c,video:{...c.video,width:{exact:front?1280:960},height:{exact:front?720:1280}}})}return getCamera.call(this,c)};""")
  # Simulate Safari-like denied outbox writes and browsers lacking randomUUID.
  if broken_storage:
   context.add_init_script("Object.defineProperty(Crypto.prototype,'randomUUID',{value:undefined,configurable:true});const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(row){if(this.name==='memories')throw new DOMException('Storage denied','DataCloneError');return put.apply(this,arguments);};")
  if zoom:
   context.add_init_script("const cap=MediaStreamTrack.prototype.getCapabilities, settings=MediaStreamTrack.prototype.getSettings, apply=MediaStreamTrack.prototype.applyConstraints;MediaStreamTrack.prototype.getCapabilities=function(){return {...cap.call(this),zoom:{min:1,max:3,step:0.2}}};MediaStreamTrack.prototype.getSettings=function(){return {...settings.call(this),zoom:this.mockZoom||1}};MediaStreamTrack.prototype.applyConstraints=async function(c){if(c.advanced?.[0]?.zoom){this.mockZoom=c.advanced[0].zoom;return;}return apply.call(this,c);};")
  page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)));return context,page
 context,page=launch()
 page.goto(base+'/invite/?event='+code);page.locator('#eventTitle').wait_for();page.wait_for_function("document.querySelector('#eventTitle').textContent==='Test wedding'");page.locator('#name').fill('Guest Test')
 assert page.locator('#feature0').inner_text().startswith('6')
 page.locator('#start').click();page.locator('#capture').wait_for(state='visible',timeout=15000);assert page.locator('#closingNotice').is_visible();page.locator('#bn').click();page.locator('#note').fill('A beautiful wedding');page.locator('#noteDone').click();page.locator('#sealNote').click();page.locator('#letterDone').wait_for(state='visible',timeout=15000);assert guest['note_count']==1
 page.locator('#bc').click();page.wait_for_function("document.querySelector('#video').videoWidth>0",timeout=8000);assert page.locator('#video').evaluate("el=>getComputedStyle(el).objectFit")=='cover'
 page.wait_for_function("document.querySelector('#viewfinder').classList.contains('framed')")
 assert page.evaluate("Math.abs(document.querySelector('#viewfinder').clientWidth/document.querySelector('#viewfinder').clientHeight-3/4)<.02")
 assert page.evaluate("document.fonts.ready.then(()=>document.fonts.check('600 14px Manrope'))")
 assert 'Manrope' in page.locator('#bc').evaluate("el=>getComputedStyle(el).fontFamily")
 assert page.locator('#bc').evaluate("el=>getComputedStyle(el).borderTopWidth")=='0px'
 assert page.evaluate('''()=>{const el=document.querySelector('#counter'),t=new Touch({identifier:1,target:el,clientX:70,clientY:100});const tap=()=>{el.dispatchEvent(new TouchEvent('touchstart',{touches:[t],bubbles:true,cancelable:true}));return el.dispatchEvent(new TouchEvent('touchend',{changedTouches:[t],bubbles:true,cancelable:true}));};return tap()&&!tap();}''')
 page.set_viewport_size({'width':320,'height':568});page.wait_for_timeout(300)
 assert page.evaluate("document.querySelector('#guestNav').getBoundingClientRect().bottom<=innerHeight+2")
 assert page.evaluate("Math.abs(document.querySelector('#viewfinder').clientWidth/document.querySelector('#viewfinder').clientHeight-3/4)<.02")
 page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(300);page.screenshot(path='/tmp/memori-v111-camera.png')
 if zoom:
  page.locator('#zoomPlus').click();page.wait_for_function("document.querySelector('#zoomReadout').textContent==='1.2×'");page.locator('#zoomMinus').click();page.wait_for_function("document.querySelector('#zoomReadout').textContent==='1×'")
 else:assert not page.locator('#zoomControls').is_visible()
 from PIL import Image
 import io
 frame_before=page.locator('#viewfinder').bounding_box()
 native_back=page.evaluate("[document.querySelector('#video').videoWidth,document.querySelector('#video').videoHeight]")
 assert native_back==[960,1280],native_back
 page.locator('#shutter').click();page.wait_for_function("document.querySelector('#counter').textContent.startsWith('5/6')",timeout=15000);assert guest['photo_count']==1
 back_photo=Image.open(io.BytesIO(next(payloads[i] for i,k in ingested.items() if k=='photo')));assert back_photo.width*4==back_photo.height*3
 page.get_by_role('button',name='Flip camera').click()
 page.wait_for_function("document.querySelector('#video').videoWidth===1280&&document.querySelector('#video').videoHeight===720&&document.querySelector('#video').readyState>=2")
 page.wait_for_timeout(250)
 frame_front=page.locator('#viewfinder').bounding_box()
 assert abs(frame_before['width']-frame_front['width'])<1 and abs(frame_before['height']-frame_front['height'])<1,(frame_before,frame_front)
 assert page.locator('#video').evaluate("el=>el.classList.contains('selfie')")
 assert page.evaluate("(()=>{const c=cameraCrop(1280,720);return c.width===540&&c.height===720&&c.x===370&&c.y===0})()")
 page.locator('#shutter').click();page.wait_for_function("document.querySelector('#counter').textContent.startsWith('4/6')",timeout=15000);assert guest['photo_count']==2
 front_photo=Image.open(io.BytesIO(list(payloads.values())[-1]));assert front_photo.width*4==front_photo.height*3
 page.locator('#lastPhoto').wait_for(state='visible',timeout=15000)
 page.locator('#galleryOpen').click();page.locator('#galleryGrid .galleryTile').first.wait_for(state='visible',timeout=15000);page.locator('#galleryGrid .galleryTile').first.click();page.wait_for_function("document.querySelector('#galleryFullImage').naturalWidth>0");assert 'contrast(1.17)' in page.locator('#galleryFullImage').evaluate("el=>getComputedStyle(el).filter")
 page.screenshot(path='/tmp/memori-v11-gallery-viewer.png',full_page=True)
 page.once('dialog',lambda d:d.accept());page.locator('#galleryDelete').click();page.wait_for_function("document.querySelector('#galleryQuota').textContent.startsWith('5/6')");assert guest['photo_count']==1
 page.locator('#galleryGrid .galleryTile').first.click();page.wait_for_function("!viewerBusy&&document.querySelector('#galleryFullImage').naturalWidth>0");page.once('dialog',lambda d:d.accept());page.locator('#galleryDelete').click();page.wait_for_function("document.querySelector('#galleryQuota').textContent.startsWith('6/6')");assert guest['photo_count']==0
 # Import from the gallery (simulated camera JPEG generated with a real canvas).
 import tempfile
 from PIL import Image
 with tempfile.NamedTemporaryFile(suffix='.jpg') as f:
  Image.new('RGB',(160,100),(124,100,72)).save(f.name,'JPEG')
  page.locator('#upload').set_input_files(f.name)
  page.wait_for_function("document.querySelector('#galleryQuota').textContent.startsWith('5/6')",timeout=15000)
 assert guest['photo_count']==1
 imported=Image.open(io.BytesIO(next(payloads[i] for i,k in ingested.items() if k=='photo')));assert imported.size==(160,100)
 page.wait_for_function("document.querySelector('#galleryGrid .galleryTile img')?.classList.contains('photoReady')&&Number(getComputedStyle(document.querySelector('#galleryGrid .galleryTile img')).opacity)>.95");page.screenshot(path='/tmp/memori-v11-gallery.png',full_page=True)
 page.locator('#galleryClose').click();page.wait_for_function("document.querySelector('#video').videoWidth>0",timeout=10000)
 fail_next=True;page.locator('#shutter').click();page.locator('#liveCapture').get_by_text('Memory is waiting in this tab only' if broken_storage else 'One memory is waiting',exact=False).wait_for(timeout=15000)
 if broken_storage:
  page.evaluate("window.dispatchEvent(new Event('online'))");page.wait_for_function("document.querySelector('#counter').textContent.startsWith('4/6')",timeout=15000)
 # Deliberately remove only local/session storage, retaining the IndexedDB backup.
 # Full Chromium process shutdown and new process with same on-disk browser profile.
 page.evaluate("localStorage.removeItem('memori-guest-v1');localStorage.removeItem('memori-last-event');sessionStorage.clear()")
 context.close();context,page=launch();page.goto(base+'/')
 page.wait_for_function("document.querySelector('#name').value==='Guest Test'");page.wait_for_function("document.querySelector('#name').readOnly")
 assert page.locator('#returnGreeting').is_visible();assert 'event='+code in page.url
 page.wait_for_function("!liveBusy&&!livePending&&liveState.guest.photo_count===2");assert signup_count==1;assert guest['photo_count']==2
 assert guest['note_count']==1

 page.locator('#start').click();page.locator('#capture').wait_for(state='visible');page.locator('#galleryOpen').click();page.locator('#galleryGrid .galleryTile').nth(1).wait_for(state='visible');page.locator('#galleryGrid .galleryTile').first.evaluate("el=>el._testMarker=true");page.locator('#galleryGrid .galleryTile').first.click();page.wait_for_function("!viewerBusy&&document.querySelector('#galleryFullImage').naturalWidth>0")
 first_src=page.locator('#galleryFullImage').get_attribute('src')
 page.locator('#galleryNext').click();assert page.locator('#galleryTitle').inner_text()=='Photo 2 / 2';page.wait_for_function("!viewerBusy");assert page.locator('#galleryFullImage').get_attribute('src')!=first_src
 frame=page.locator('#galleryImageFrame').bounding_box();x=frame['x']+frame['width']/2;y=frame['y']+frame['height']/2
 page.mouse.move(x-55,y);page.mouse.down();page.mouse.move(x+80,y,steps=5);page.mouse.up();page.wait_for_function("!viewerBusy&&galleryIndex===0");assert page.locator('#galleryFullImage').get_attribute('src')==first_src
 page.locator('#galleryBack').click();assert page.locator('#galleryGrid .galleryTile').first.evaluate("el=>el._testMarker") is True
 page.locator('#galleryGrid .galleryTile').first.click();page.wait_for_function("!viewerBusy");page.keyboard.press('ArrowRight');page.wait_for_function("!viewerBusy&&galleryIndex===1");page.keyboard.press('ArrowLeft');page.wait_for_function("!viewerBusy&&galleryIndex===0");assert page.locator('#galleryTitle').inner_text()=='Photo 1 / 2';page.locator('#galleryClose').click();page.locator('#bt').click();page.locator('#rec').click();page.wait_for_timeout(1400);page.locator('#tapeStop').click();page.locator('#tapeSave').wait_for(state='visible',timeout=10000);page.locator('#tapeSave').click();page.locator('#tapeComplete').wait_for(state='visible',timeout=18000);assert guest['tape_count']==1
 page.locator('.exit').click()
 for language,title in [('sq','Fotot e mia'),('mk','Мои фотографии'),('tr','Fotoğraflarım'),('en','My Photos')]:
  page.locator('#lang').select_option(language);assert page.locator('#galleryTitle').text_content()==title
 # If credentials are gone but a registration marker remains, fail closed
 # instead of creating a duplicate anonymous identity.
 page.evaluate("""()=>new Promise((resolve,reject)=>{localStorage.removeItem('memori-guest-v1');sessionStorage.clear();const r=indexedDB.open('memori-guest-state-v1',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('state','readwrite');tx.objectStore('state').delete('memori-guest-v1');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=reject;};r.onerror=reject;})""")
 context.close();context,page=launch();page.goto(base+'/?event='+code)
 page.wait_for_function("liveProblem==='guest_session_lost'");assert page.locator('#start').is_disabled();assert signup_count==1
 assert 'Your saved memories are safe' in page.locator('#liveWelcome').inner_text()
 assert not errors,errors
 print('Guest browser smoke tests passed: gallery, private assets, delete/refund, gallery import, zoom gating,', 'storage denied + UUID fallback + in-tab retry' if broken_storage else 'durable outbox + reload retry', 'fixed 3:4 front/back camera and original import proportions, mic, note, JPEG/WAV, full browser restart + IndexedDB session/event restoration, quotas.')
 page.screenshot(path='/tmp/memori-live-guest.png',full_page=True)
 context.close();shutil.rmtree(profile,ignore_errors=True)
server.shutdown()
