import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {join} from 'node:path';
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
const boot=read('landing/boot.js'), site=read('landing/site.js'), html=read('landing/index.html');
function storage(data={},blocked=false){return{getItem(k){if(blocked)throw Error('blocked');return data[k]??null},setItem(k,v){if(blocked)throw Error('blocked');data[k]=v}}}
function bootEnv({url='https://memori-events.pages.dev/',local=storage(),session=storage(),reduced=false}={}){
 const classes=new Set();let redirect='',timer;
 const loc={href:url,replace(v){redirect=v}};
 const on={}; const win={localStorage:local,sessionStorage:session,matchMedia:()=>({matches:reduced}),addEventListener:(k,f)=>{on[k]=f}};
 runInNewContext(boot,{URL,location:loc,window:win,document:{documentElement:{classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)}}},setTimeout:f=>{timer=f}});
 return {classes,redirect,done:()=>timer?.(),on};
}
const l=storage(),s=storage();
const initial=bootEnv({local:l,session:s});assert(initial.classes.has('opening'));initial.done();assert(!initial.classes.has('opening'));
assert(!bootEnv({local:l,session:s}).classes.has('opening'),'intro should not replay after refresh');
assert(!bootEnv({reduced:true}).classes.has('opening'));
assert(!bootEnv({local:storage({},true),session:storage({},true)}).classes.has('opening'));
const ses=storage();assert(bootEnv({local:storage({},true),session:ses}).classes.has('opening'));assert(!bootEnv({local:storage({},true),session:ses}).classes.has('opening'));
for(const query of ['?event=example&v=cinema132','?demo=1&album=1&cinema=1&photos=10','?cinemaEvent=sample&manager=admin&render=phone','?event=']){
 const url='https://memori-events.pages.dev/'+query+'#test';const result=bootEnv({url});assert.equal(result.redirect,'https://memori-events.pages.dev/experience.html'+query+'#test');assert(!result.classes.has('opening'));
}
assert(!bootEnv({url:'https://memori-events.pages.dev/?lang=sq'}).redirect);
let inviteTarget='';
runInNewContext(read('landing/invite-open.js'),{URL,URLSearchParams,location:{href:'https://memori-events.pages.dev/invite/?event=sample',search:'?event=sample',replace:v=>inviteTarget=v}});
assert.equal(inviteTarget,'https://memori-events.pages.dev/experience.html?event=sample&v=cinema132');
// Minimal DOM for pure UI controller tests; no auth, storage API or public email is invoked.
const nodes=new Map();
function element(id='',value=''){
 const attrs=new Map(), events={};
 return {id,value,textContent:'',dataset:{},hidden:id==='mobile-menu',attributes:attrs,events,
 setAttribute(k,v){attrs.set(k,v)},getAttribute(k){return attrs.get(k)||null},addEventListener(k,f){events[k]=f},replaceChildren(...parts){this.textContent=parts.map(p=>p.textContent||'').join('')},focus(){this.focused=true},select(){this.selected=true},classList:{add(){}},closest(){return null}};
}
for(const id of ['language','menu-toggle','watch-demo','copy-fallback','booking-status','mobile-menu','return-guest','booking-form','copy-booking'])nodes.set(id,element(id));
nodes.get('menu-toggle').setAttribute('aria-expanded','false');
const fields={name:'Test & Friend',email:'guest@example.invalid',type:'wedding',date:'2027-01-10',venue:'Test city',details:'Please send information.'};
const form=nodes.get('booking-form');form.elements={namedItem:k=>({value:fields[k]})};form.reportValidity=()=>true;
const textNodes=[...html.matchAll(/<([a-z][a-z0-9]*)\b[^>]*\bdata-t="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/gi)].map(m=>{const e=element();e.dataset.t=m[2];e.textContent=m[3].replaceAll(/<[^>]*>/g,'').trim();return e});
assert(textNodes.length>60);
const sceneNodes=new Map(['.scan-photo','.capture-photo','.relive-photo'].map(k=>[k,element()]));
const doc={documentElement:{lang:'en'},title:'',events:{},getElementById:k=>nodes.get(k),querySelectorAll:()=>textNodes,querySelector:k=>sceneNodes.get(k),createElement:()=>element(),createTextNode:textContent=>({textContent}),addEventListener(k,f){this.events[k]=f}};
let copied='';const loc={search:'',href:'https://memori-events.pages.dev/'};
const sandbox={document:doc,location:loc,navigator:{language:'en',languages:['en'],clipboard:{writeText:async m=>{copied=m}}},localStorage:storage(),sessionStorage:storage(),URLSearchParams,window:{matchMedia:()=>({addEventListener(){}})}};
const instrumented=site.replace('  applyLanguage();\n})();','  globalThis.testLex=lex; applyLanguage();\n})();');
runInNewContext(instrumented,sandbox);
const lex=sandbox.testLex;
assert(lex);
for (const lang of ['sq','mk','tr']){
 for(const key of Object.keys(lex.en))assert(typeof lex[lang][key]==='string'&&lex[lang][key].trim(),lang+' missing '+key);
 nodes.get('language').value=lang;nodes.get('language').events.change();
 assert.equal(doc.documentElement.lang,lang);assert(nodes.get('watch-demo').href.endsWith('&lang='+lang));
}
nodes.get('language').value='en';nodes.get('language').events.change();
const menu=nodes.get('menu-toggle'), panel=nodes.get('mobile-menu');menu.events.click();assert(!panel.hidden);assert.equal(menu.getAttribute('aria-expanded'),'true');doc.events.keydown({key:'Escape'});assert(panel.hidden&&menu.focused);
let prevented=false;form.events.submit({preventDefault(){prevented=true}});assert(prevented);assert(loc.href.startsWith('mailto:xhaferidesign@gmail.com?'));assert(decodeURIComponent(loc.href).includes('Test & Friend'));assert(decodeURIComponent(loc.href).includes('guest@example.invalid'));
await nodes.get('copy-booking').events.click();assert(copied.includes('Please send information.'));
sandbox.navigator.clipboard.writeText=async()=>{throw Error('blocked')};
await nodes.get('copy-booking').events.click();assert(!nodes.get('copy-fallback').hidden&&nodes.get('copy-fallback').selected);
fields.details='ж'.repeat(750);loc.href='https://memori-events.pages.dev/';form.events.submit({preventDefault(){}});assert.equal(loc.href,'https://memori-events.pages.dev/');assert(nodes.get('copy-fallback').value.includes(fields.details));
const out=path=>new URL('_pages/'+path,root);
assert.equal(readFileSync(out('experience.html'),'utf8'),read('index.html'));
assert.equal(readFileSync(out('index.html'),'utf8'),html);
for(const file of ['landing/boot.js','landing/site.js','landing/style.css','landing/hero.jpg','landing/poster.jpg','landing/scan.jpg','landing/capture.jpg','landing/relive.jpg','experience.html','admin/index.html','organizer/index.html','invite/index.html','album/cinema.js','manage/app.js','manage/guest-app.js','robots.txt'])assert(existsSync(out(file)),file+' missing from build');
for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)){
 const value=m[1].replaceAll('&amp;','&');if(/^(?:https?:|mailto:|#)/.test(value))continue;
 const u=new URL(value,'https://memori-events.pages.dev/');const file=u.pathname.replace(/^\//,'');const resolved=out(file||'index.html');
 assert(existsSync(resolved),'broken local link '+value);
 if(statSync(resolved).isDirectory())assert(existsSync(out(file+'index.html')),'missing index '+value);
}
const headers=readFileSync(out('_headers'),'utf8');assert(!headers.split('\n/\n')[0].includes('X-Robots-Tag'));assert(headers.includes('/experience\n  Cache-Control: no-cache\n  X-Robots-Tag: noindex, nofollow')); assert(headers.includes("frame-ancestors 'none'"));
assert(html.includes('action="mailto:xhaferidesign@gmail.com" method="post"'));
console.log('PASS: first-visit and reduced-motion intro, legacy event/demo/render redirects, QR entry, all four localizations, menu, mailto inquiry, clipboard fallback, asset links, isolated original app and indexing policy.');
