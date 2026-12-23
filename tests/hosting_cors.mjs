import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';

const origins = ['https://xartan10-creator.github.io','https://memori-events.pages.dev'];
for (const name of ['memori-ingest','memori-photo','memori-cinema']) {
  // Run the actual handler against stubbed clients; all these requests must
  // terminate before calling any auth, storage or database API.
  let handler;
  const source = readFileSync(new URL('../supabase/functions/'+name+'/index.ts',import.meta.url),'utf8')
    .replace(/^import .*;\s*$/gm,'');
  const fakeClient = () => new Proxy({}, {get(){throw Error('Unexpected backend request');}});
  vm.runInNewContext(stripTypeScriptTypes(source),{
    Deno:{env:{get:()=> 'test'},serve:fn=>{handler=fn;}},
    createClient:fakeClient, Response, Request, Set, console
  });
  assert.equal(typeof handler,'function');
  for (const origin of origins) {
    const preflight=await handler(new Request('https://test.invalid',{method:'OPTIONS',headers:{origin}}));
    assert.equal(preflight.status,204);
    assert.equal(preflight.headers.get('access-control-allow-origin'),origin);
    assert.equal(preflight.headers.get('vary'),'Origin');
    const noAuth=await handler(new Request('https://test.invalid',{method:'POST',headers:{origin}}));
    assert.equal(noAuth.status,401);
    assert.equal(noAuth.headers.get('access-control-allow-origin'),origin);
  }
  for (const origin of ['https://foreign.invalid', 'https://memori-events.pages.dev.foreign.invalid','null']) {
    const denied=await handler(new Request('https://test.invalid',{method:'OPTIONS',headers:{origin}}));
    assert.equal(denied.status,403);
    assert.equal(denied.headers.get('access-control-allow-origin'),null);
  }
  const legacy=await handler(new Request('https://test.invalid',{method:'POST'}));
  assert.equal(legacy.status,401);
  console.log(name+': old and new origins allowed; foreign origins denied; JWT still required');
}
