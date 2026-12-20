"""Regression: production renderer still binds its button while the cinema atlas warms up."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import os
os.chdir(Path(__file__).resolve().parents[1])
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
stub="""window.MemoriCinema={
  begin:async()=>({status:'rendering',album:'mock-album'}),
  verify:async()=>{throw Object.assign(Error('not uploaded'),{status:422})},
  load:async()=>({event:{title:'QA test',event_date:'2026-12-31'},settings:{appearance:{locale:'sq'}},cinema:{finale_style:'collage'},memories:[{id:'p1',type:'photo',guest:'QA',guestId:'g1',data:'private/qa-photo'}]}),
  media:async()=>{if(location.search.includes('broken=1'))throw Error('Test unavailable media');return (await fetch('album/wedding-1.jpg')).blob()}
};"""
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    for aspect in ['portrait','landscape']:
        page=browser.new_page(viewport={'width':1280,'height':720})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/manage/app.js?*',lambda route:route.fulfill(status=200,content_type='text/javascript',body=stub))
        page.route('https://fonts.googleapis.com/**',lambda route:route.abort())
        # This test concerns entry routing only and does not encode or upload a real video.
        page.goto(base+'?cinemaEvent=00000000-0000-0000-0000-000000000000&manager=admin&render='+aspect)
        page.wait_for_function("typeof CINE!=='undefined' && CINE.atlas && !$('albumBegin').disabled",timeout=20000)
        expected='Generate & save '+('phone' if aspect=='portrait' else 'projector')+' video'
        assert page.locator('#albumBegin').inner_text()==expected,page.locator('#albumBegin').inner_text()
        page.evaluate("exportAlbum=(w,h,production)=>{window.renderCall={w,h,production,aspect:A.production.aspect}}")
        page.click('#albumBegin')
        assert page.evaluate("window.renderCall")=={'w':0,'h':0,'production':True,'aspect':aspect}
        assert not errors,errors
        print(aspect,'production route passed',flush=True)
        page.close()
    page=browser.new_page()
    page.route('**/manage/app.js?*',lambda route:route.fulfill(status=200,content_type='text/javascript',body=stub))
    page.route('https://fonts.googleapis.com/**',lambda route:route.abort())
    page.goto(base+'?cinemaEvent=00000000-0000-0000-0000-000000000000&manager=admin&render=portrait&broken=1')
    page.wait_for_function("document.querySelector('#albumInfo').textContent.includes('could not be loaded')",timeout=20000)
    assert page.locator('#albumBegin').is_disabled()
    print('Unavailable private media remains blocked',flush=True)
    browser.close()
