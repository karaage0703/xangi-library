import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createExtensionServer} from '../src/server.mjs';
import {once} from 'node:events';

test('managed API: auth, validation, OCR, partial provider outage',async t=>{
  const app=await createExtensionServer({root:new URL('../',import.meta.url),token:'test'});
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  t.after(()=>app.close());
  const base='http://127.0.0.1:'+app.server.address().port;
  const local=fetch;
  const get=path=>local(base+path,{headers:{authorization:'Bearer test'}});
  assert.equal((await local(base+'/health')).status,401);
  assert.deepEqual(await (await get('/health')).json(),{ready:true});
  const ui = await get('/ui');
  assert.equal(ui.status, 200);
  assert.equal(ui.headers.get('content-type').split(';')[0], 'text/html');
  assert.match(await ui.text(), /<nav[^>]*><button id="home">ホーム/);
  for(const path of ['/thumbnail?url=https://example.org/a.jpg','/thumbnail?url=https://dl.ndl.go.jp/other','/search?q=x&source=__proto__','/search?q=x&limit=21','/search','/page?pid=../&page=1'])
    assert.equal((await get(path)).status,400);
  t.mock.method(globalThis,'fetch',async url=>{
    if(url.includes('/page/'))return Response.json({coordjson:'[{"contenttext":"猫"}]'});
    if(url.includes('/book/'))return Response.json({list:[{id:'42',title:'猫'}]});
    throw new Error('offline');
  });
  assert.equal((await (await get('/page?pid=42&page=5')).json()).ocr,'猫');
  const result=await (await get('/search?q=cat')).json();
  assert.equal(result.items[0].title,'猫');
  assert.equal(result.errors.length,3);
  assert.equal((await get('/search?q=cat&source=osaka')).status,502);
  assert.equal((await get('/thumbnail?url='+encodeURIComponent('https://image.oml.city.osaka.lg.jp/da/download/?id=1&size=full&type=image&file=a.jpg'))).status,400);
});
