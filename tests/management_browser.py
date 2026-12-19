"""Local browser smoke test with mocked Auth/Data API, real SQL tested separately."""
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import os, json, base64, time
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1])
server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
uid='11111111-1111-4111-8111-111111111111'
eid='22222222-2222-4222-8222-222222222222'
user={'id':uid,'aud':'authenticated','role':'authenticated','email':'test@example.invalid','email_confirmed_at':'2026-01-01T00:00:00Z','created_at':'2026-01-01T00:00:00Z','is_anonymous':False,'app_metadata':{},'user_metadata':{}}
def enc(data):return base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip('=')
jwt=enc({'alg':'HS256','typ':'JWT'})+'.'+enc({'sub':uid,'exp':int(time.time())+3600,'role':'authenticated','aud':'authenticated'})+'.test'
event={'id':eid,'join_code':'33333333-3333-4333-8333-333333333333','title':'Example Test Event','event_date':'2026-12-31','event_type':'wedding','status':'upcoming','collection_closes_at':None,'scheduled_reveal_at':None,'revealed_at':None,'guest_access_until':None}
stats={'guests':12,'contributors':8,'photos':25,'notes':4,'tapes':3,'pending':0,'failed':0,'removed':0,'contribution_bytes':925000,'album_bytes':0,'reveal_ready':False}
settings={'event_id':eid,'photo_limit':6,'note_limit':2,'tape_limit':1,'tape_max_seconds':60,'appearance':{}}
denied=False
def fake(route):
 req=route.request; url=req.url; path=url.split('supabase.co')[1].split('?')[0]
 if req.method=='OPTIONS':return route.fulfill(status=204,headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*'})
 if path=='/auth/v1/token':result={'access_token':jwt,'refresh_token':'mock-refresh','expires_in':3600,'token_type':'bearer','user':user}
 elif path=='/auth/v1/user':result=user
 elif path=='/auth/v1/logout':return route.fulfill(status=204,headers={'access-control-allow-origin':'*'})
 elif path=='/auth/v1/otp':result={}
 elif path=='/rest/v1/admins':result=None if denied else {'user_id':uid}
 elif path=='/rest/v1/events':result=[event]
 elif path=='/rest/v1/event_settings':result=settings
 elif path=='/rest/v1/organizers':result=[]
 elif path=='/rest/v1/albums':result=[]
 elif path=='/rest/v1/contributions':result=[{'id':'44444444-4444-4444-8444-444444444444','kind':'note','status':'ready','note_payload':{'text':'Synthetic test note'},'created_at':'2026-12-19T12:00:00Z','guests':{'display_name':'Guest Test'}}]
 elif path=='/rest/v1/rpc/memori_manage_stats':result=stats
 elif path=='/rest/v1/rpc/memori_update_event':result=None
 else:raise RuntimeError('Unexpected route '+path)
 route.fulfill(status=200,content_type='application/json',body=json.dumps(result),headers={'access-control-allow-origin':'*'})
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':1440,'height':900})
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route('https://vyihjpcorwmglqxrevec.supabase.co/**',fake)
 page.goto(base+'/admin/');page.get_by_role('heading',name='Welcome back.').wait_for()
 page.locator('#login-email').fill(user['email']);page.locator('#login-password').fill('fake-password-test');page.get_by_role('button',name='Sign in',exact=True).click()
 page.get_by_role('heading',name='Example Test Event').wait_for(timeout=10000);page.locator('#stats').get_by_text('25',exact=True).wait_for()
 page.screenshot(path='/tmp/memori-dashboard-desktop.png',full_page=True)
 page.get_by_role('button',name='Invitation',exact=True).click();page.locator('#download-qr').wait_for();assert page.locator('#qr').get_attribute('src').startswith('data:image/png')
 page.get_by_role('button',name='Settings',exact=True).click();assert page.locator('#photo').input_value()=='6';assert page.locator('#note').input_value()=='2';assert page.locator('#tape').input_value()=='1'
 page.get_by_role('button',name='Memories',exact=True).click();page.get_by_role('button',name='View',exact=True).click();page.get_by_text('Synthetic test note',exact=True).wait_for();page.get_by_role('button',name='Close',exact=True).click()
 page.get_by_role('button',name='Reveal',exact=True).click();assert page.locator('#reveal-now').is_disabled()
 page.set_viewport_size({'width':390,'height':844});page.get_by_role('button',name='Overview',exact=True).click();assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 page.screenshot(path='/tmp/memori-dashboard-phone.png',full_page=True)
 page.get_by_role('button',name='Sign out',exact=True).click();page.get_by_role('heading',name='Welcome back.').wait_for()
 denied=True
 page.locator('#login-email').fill(user['email']);page.locator('#login-password').fill('fake-password-test');page.get_by_role('button',name='Sign in',exact=True).click();page.get_by_text('This account is not a Memori administrator.',exact=True).wait_for(timeout=10000)
 page.goto(base+'/organizer/');page.get_by_role('heading',name='Your event, beautifully managed.').wait_for();page.locator('#login-email').fill(user['email']);page.get_by_role('button',name='Send sign-in link').click();page.get_by_text('If your address is eligible',exact=False).wait_for()
 assert not errors,errors
 print('Management browser smoke tests passed (mocked API); desktop/mobile, role denial, QR, defaults, reveal gating, magic-link request and private note viewer.')
 browser.close()
server.shutdown()
