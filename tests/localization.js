const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const catalogs=['liveWords','saveFailureWords','returnWords','guestFilmWords','galleryWords','tr','welcomeWords','captureWords','tapeText','tapeReviewText','polishWords','typingWords','albumLex','orgLex'];
const ctx=vm.createContext({});
for(const name of catalogs){
 const start=html.indexOf('const '+name+'=');
 assert.ok(start>=0,name);
 // The catalogs contain only object/array/string literals. Locate the first closing object (all four languages).
 const end=html.indexOf('};',start);
 vm.runInContext(html.slice(start,end+2),ctx);
 const data=vm.runInContext(name,ctx);
 for(const locale of ['en','sq','mk','tr']){
  assert.equal(data[locale].length,data.en.length,name+' '+locale);
  for(let j=0;j<data.en.length;j++)assert.ok(typeof data[locale][j]==='string'&&data[locale][j].trim(),name+' '+locale+' '+j);
 }
}
assert.equal(vm.runInContext('tr.sq[1]',ctx),'Emri yt');
assert.equal(vm.runInContext('polishWords.sq[0]',ctx),'Lër një kujtim');
assert.equal(vm.runInContext('guestFilmWords.sq[12]',ctx),'Shikoje përsëri');
assert.ok(vm.runInContext('galleryWords.sq[17].includes("{n}")',ctx));
assert.ok(html.includes('modalitet privat'));
assert.ok(html.includes('tapeQuotaLabel()'));
const cine=fs.readFileSync(path.join(root,'album/cinema.js'),'utf8');
assert.ok(cine.includes('Krijuar me ndihmën tuaj.'));
const magic=fs.readFileSync(path.join(root,'album/magic.js'),'utf8');
assert.ok(magic.includes('Një zë që mbetet'));
console.log('All 14 catalogs have complete nonempty copy in all four locales; Albanian wording and placeholders verified.');
