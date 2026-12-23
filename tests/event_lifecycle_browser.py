"""Mobile admin lifecycle UI with synthetic Auth/Data API/Storage responses."""
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
import os,json,base64,time
os.chdir(Path(__file__).resolve().parents[1])
server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
uid='11111111-1111-4111-8111-111111111111'
eid='22222222-2222-4222-8222-222222222222'
user={'id':uid,'aud':'authenticated','role':'authenticated','email':'test@example.invalid','email_confirmed_at':'2026-01-01T00:00:00Z','created_at':'2026-01-01T00:00:00Z','is_anonymous':False,'app_metadata':{},'user_metadata':{}}
enc=lambda x:base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip('=')
jwt=enc({'alg':'HS256','typ':'JWT'})+'.'+enc({'sub':uid,'exp':int(time.time())+3600,'role':'authenticated','aud':'authenticated'})+'.test'
session={'access_token':jwt,'refresh_token':'mock-refresh','expires_in':3600,'token_type':'bearer','user':user}
event={'id':eid,'join_code':'33333333-3333-4333-8333-333333333333','title':'Synthetic Event','event_date':'2026-12-31','event_type':'wedding','status':'collecting','collection_closes_at':None,'scheduled_reveal_at':None,'revealed_at':None,'guest_access_until':None,'purge_requested_at':None}
stats={'guests':2,'contributors':1,'photos':1,'notes':1,'tapes':0,'pending':0,'failed':0,'removed':0,'contribution_bytes':1000,'album_bytes':0,'reveal_ready':False}
settings={'event_id':eid,'photo_limit':6,'note_limit':2,'tape_limit':1,'tape_max_seconds':60,'appearance':{}}
deleted=False;requests=[]
def fake(route):
 global deleted
 req=route.request;path=req.url.split('supabase.co')[1].split('?')[0]
 headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*'}
 if req.method=='OPTIONS':return route.fulfill(status=204,headers=headers)
 if path=='/auth/v1/token':r=session
 elif path=='/auth/v1/user':r=user
 elif path=='/rest/v1/admins':r={'user_id':uid}
 elif path=='/rest/v1/events':r=[] if deleted else [event]
 elif path=='/rest/v1/event_settings':r=settings
 elif path=='/rest/v1/organizers':r=[]
 elif path=='/rest/v1/albums':r=[]
 elif path=='/rest/v1/event_cinema_settings':r=None
 elif path=='/rest/v1/rpc/memori_manage_stats':r=stats
 elif path=='/rest/v1/rpc/memori_admin_archive_event':
  assert req.post_data_json=={'p_event':eid};event['status']='archived';requests.append('archive');r=None
 elif path=='/functions/v1/memori-event-delete':
  assert req.headers['x-memori-event']==eid and req.post_data=='Synthetic Event'
  requests.append('delete')
  if not event['purge_requested_at']:
   event['purge_requested_at']='2026-12-23T10:00:00Z';r={'status':'waiting','retryAfter':300}
  else:deleted=True;r={'status':'deleted'}
 else:raise RuntimeError('Unexpected '+path)
 return route.fulfill(status=200,headers=headers,content_type='application/json',body=json.dumps(r))
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':390,'height':844});errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('https://vyihjpcorwmglqxrevec.supabase.co/**',fake)
 page.goto(base+'/admin/')
 page.locator('#login-email').fill(user['email']);page.locator('#login-password').fill('synthetic-password');page.get_by_role('button',name='Sign in',exact=True).click()
 page.get_by_role('heading',name='Synthetic Event').wait_for()
 page.get_by_role('button',name='Settings',exact=True).click()
 page.locator('#delete-event').click()
 assert page.locator('#confirm-delete-event').is_disabled()
 page.locator('#delete-event-name').fill('wrong');assert page.locator('#confirm-delete-event').is_disabled()
 page.locator('#cancel-delete-event').click();assert not requests
 page.once('dialog',lambda d:d.accept());page.locator('#archive-event').click()
 page.get_by_text('Event archived. Your memories are preserved.').wait_for()
 assert page.locator('#archived-events').get_attribute('aria-pressed')=='true'
 assert requests==['archive']
 page.get_by_role('button',name='Settings',exact=True).click()
 page.locator('#delete-event').click();page.locator('#delete-event-name').fill('Synthetic Event')
 assert page.locator('#confirm-delete-event').is_enabled()
 page.locator('#confirm-delete-event').click()
 page.get_by_text('Event closed. Finish permanent deletion from Archived in 5 minute(s).').wait_for()
 page.get_by_role('button',name='Settings',exact=True).click()
 page.get_by_role('button',name='Finish permanent deletion').click()
 page.locator('#delete-event-name').fill('Synthetic Event');page.locator('#confirm-delete-event').click()
 page.get_by_text('Event and its stored memories permanently deleted.').wait_for()
 page.get_by_role('heading',name='No archived events').wait_for()
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 assert requests==['archive','delete','delete'];assert not errors,errors
 browser.close()
server.shutdown()
print('Mobile lifecycle UI: exact confirmation, cancellation, archive filter, resumable deletion and no horizontal overflow passed.')
