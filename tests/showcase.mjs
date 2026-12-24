import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const server=spawn('python',['-m','http.server','8769','--bind','127.0.0.1','--directory','_pages'],{stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
await wait(300);
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
try{
 for(const [width,height] of [[390,844],[1366,768]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'no-preference'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{const AudioOrig=window.Audio;window.Audio=function(...a){const el=new AudioOrig(...a);window.showcaseAudio=el;return el};});
  await page.goto('http://127.0.0.1:8769/?lang=en');
  await page.locator('#watch-demo').click();
  await page.locator('#showcase-play').click();
  const productionMosaic=await page.evaluate(()=>({ok:CINE.mosaic.ok,tiles:CINE.mosaic.unique,score:window.showcaseAudio.src}));
  assert.equal(productionMosaic.ok,true);assert(productionMosaic.tiles>=8);
  assert(productionMosaic.score.endsWith('showcase-score.mp3?v=2'));
  await page.locator('#showcase-controls').waitFor({state:'visible',timeout:15000});
  await page.waitForFunction(()=>Number(document.querySelector('#showcase-progress').value)>1);
  await page.locator('#showcase-pause').click();assert.equal(await page.locator('#showcase-pause').innerText(),'Continue');
  const paused=await page.locator('#showcase-progress').evaluate(e=>e.value);
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#showcase-progress').evaluate(e=>e.value),paused);
  await page.locator('#showcase-pause').click();assert.equal(await page.locator('#showcase-pause').innerText(),'Pause');
  await page.waitForFunction(p=>document.querySelector('#showcase-progress').value>p,paused);
  await page.locator('#showcase-sound').click();assert.equal(await page.locator('#showcase-sound').innerText(),'Unmute');
  await page.locator('#showcase-book').waitFor({state:'visible',timeout:55000});
  await page.locator('#showcase-play').click();
  await page.locator('#showcase-controls').waitFor({state:'visible'});
  await page.locator('#showcase-close').click();assert.equal(await page.locator('#showcase').evaluate(e=>e.open),false);
  assert.deepEqual(errors,[]);
  console.log('PASS showcase',width,height);
  await page.close();
 }
}finally{await browser.close();server.kill()}
