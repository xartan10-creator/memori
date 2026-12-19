"""Mock API, genuine mobile browser and IndexedDB. No real wedding records used."""
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
import os,json,time,base64
os.chdir(Path(__file__).resolve().parents[1]);server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler);Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}';uid='11111111-1111-4111-8111-111111111111';eid='22222222-2222-4222-8222-222222222222';code='33333333-3333-4333-8333-333333333333';gid='44444444-4444-4444-8444-444444444444'
user={'id':uid,'aud':'authenticated','role':'authenticated','created_at':'2026-01-01T00:00:00Z','is_anonymous':True,'app_metadata':{},'user_metadata':{}}
enc=lambda d:base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
jwt=enc({'alg':'HS256','typ':'JWT'})+'.'+enc({'sub':uid,'exp':int(time.time())+3600,'role':'authenticated','aud':'authenticated','is_anonymous':True})+'.test'
session={'access_token':jwt,'refresh_token':'mock-refresh','expires_in':3600,'token_type':'bearer','user':user}
event={'id':eid,'title':'Test wedding','event_type':'wedding','event_date':'2026-12-31','status':'collecting','photo_limit':6,'note_limit':2,'tape_limit':1,'tape_max_seconds':60,'appearance':{'theme':'charcoal','locale':'en'},'collection_closes_at':None,'scheduled_reveal_at':None}
guest=None;ingested={};fail_next=False;signup_count=0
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
 elif path=='/rest/v1/guests':result=[guest] if guest else []
 elif path=='/rest/v1/rpc/memori_join_event':
  if guest is None:guest={'id':gid,'display_name':req.post_data_json['p_display_name'],'photo_count':0,'note_count':0,'tape_count':0}
  result=gid
 elif path=='/functions/v1/memori-ingest':
  k=req.headers['x-memori-kind'];i=req.headers['x-memori-client'];payload=req.post_data_buffer
  if fail_next:fail_next=False;status=503;result={'error':'interrupted'}
  else:
   assert req.headers['x-memori-event']==eid and payload
   if k=='photo':assert payload[:2]==b'\xff\xd8' and len(payload)<=400000
   if k=='tape':assert payload[:4]==b'RIFF' and len(payload)<=1920044
   if i not in ingested:ingested[i]=k;guest[k+'_count']+=1
   result={'status':'ready','id':i}
 else:raise RuntimeError('Unexpected '+path)
 route.fulfill(status=status,content_type='application/json',headers=cors,body=json.dumps(result))
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 context=browser.new_context(viewport={'width':390,'height':844},permissions=['camera','microphone'])
 page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route('https://vyihjpcorwmglqxrevec.supabase.co/**',fake);page.route('https://fonts.googleapis.com/**',lambda route:route.abort())
 # Simulate Safari-like denied outbox writes and browsers lacking randomUUID.
 broken_storage=os.environ.get('MEMORI_TEST_STORAGE_ERROR')=='1'
 if broken_storage:
  page.add_init_script("Object.defineProperty(Crypto.prototype,'randomUUID',{value:undefined,configurable:true});const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(row){if(this.name==='memories')throw new DOMException('Storage denied','DataCloneError');return put.apply(this,arguments);};")
 page.goto(base+'/invite/?event='+code);page.locator('#eventTitle').wait_for();page.wait_for_function("document.querySelector('#eventTitle').textContent==='Test wedding'");page.locator('#name').fill('Guest Test')
 assert page.locator('#feature0').inner_text().startswith('6')
 page.locator('#start').click();page.locator('#capture').wait_for(state='visible',timeout=15000);page.locator('#bn').click();page.locator('#note').fill('A beautiful wedding');page.locator('#noteDone').click();page.locator('#sealNote').click();page.locator('#letterDone').wait_for(state='visible',timeout=15000);assert guest['note_count']==1
 page.locator('#bc').click();page.wait_for_function("document.querySelector('#video').videoWidth>0",timeout=8000);page.locator('#shutter').click();page.wait_for_function("document.querySelector('#counter').textContent.startsWith('5/6')",timeout=15000);assert guest['photo_count']==1
 fail_next=True;page.locator('#shutter').click();page.locator('#liveCapture').get_by_text('Memory is waiting in this tab only' if broken_storage else 'One memory is waiting',exact=False).wait_for(timeout=15000)
 if broken_storage:
  page.locator('#liveCapture').get_by_role('button',name='Retry').click();page.wait_for_function("document.querySelector('#counter').textContent.startsWith('4/6')",timeout=15000)
 page.reload();page.wait_for_function("document.querySelector('#name').value==='Guest Test'");page.wait_for_function("document.querySelector('#feature0').textContent.startsWith('6')");page.wait_for_timeout(1500);assert signup_count==1;assert guest['photo_count']==2
 page.locator('#start').click();page.locator('#capture').wait_for(state='visible');page.locator('#bt').click();page.locator('#rec').click();page.wait_for_timeout(1400);page.locator('#tapeStop').click();page.locator('#tapeSave').wait_for(state='visible',timeout=10000);page.locator('#tapeSave').click();page.locator('#tapeComplete').wait_for(state='visible',timeout=18000);assert guest['tape_count']==1
 assert not errors,errors
 print('Guest browser smoke tests passed:', 'storage denied + UUID fallback + in-tab retry' if broken_storage else 'durable outbox + reload retry', 'camera/mic, note, JPEG/WAV, returning guest, quotas.')
 page.screenshot(path='/tmp/memori-live-guest.png',full_page=True)
 browser.close()
server.shutdown()
