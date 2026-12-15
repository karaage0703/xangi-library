import test from 'node:test';
import assert from 'node:assert/strict';
import { crc32, deflateRawSync } from 'node:zlib';
import { aozora, openlibrary, osaka } from '../src/foreign.mjs';

function archive(csv) {
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50);
  header.writeUInt16LE(8, 8);
  header.writeUInt32LE(crc32(Buffer.from(csv)), 14);
  return Buffer.concat([header, deflateRawSync(Buffer.from(csv))]);
}

test('Aozora rejects invalid archives, retries, and caches an indexed catalog', async t => {
  const card = 'https://www.aozora.gr.jp/cards/000148/card789.html';
  const csv = [
    '\uFEFF作品ID,作品名,作品名読み,副題,姓,名,役割フラグ,初出,図書カードURL,XHTML/HTMLファイルURL',
    '1,子猫,こねこ,,夏目,漱石,著者,,' + card + ',',
    '2,猫,ねこ,,夏目,漱石,著者,"1905年,\n新版",' + card + ',https://www.aozora.gr.jp/cards/000148/files/789_14547.html',
    '2,猫,ねこ,,山田,太郎,翻訳者,,' + card + ',',
    '3,猫,ねこ,,夏目,漱石,著者,,https://example.org/,',
  ].join('\r\n');
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => new Response(++calls === 1 ? 'broken' : archive(csv)));
  await assert.rejects(aozora('猫'), /ZIP/);
  const [first, second] = await Promise.all([aozora('猫', 1), aozora('夏目漱石')]);
  assert.equal(first.length, 1);
  assert.equal(first[0].year, '1905');
  assert.equal(first[0].title, '猫');
  assert.equal(first[0].author, '夏目 漱石');
  assert.equal(first[0].url, card);
  assert.match(first[0].textUrl, /789_14547\.html$/);
  assert.equal(second.length, 2);
  assert.equal(calls, 2);
});

test('Open Library encodes query, excludes invalid links and enforces rate limit', async t => {
  await assert.rejects(openlibrary('猫'), /3文字/);
  const query = 'cats & dogs';
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(new URL(url).searchParams.get('q'), query);
    return Response.json({ docs: [
      { key: '//evil', title: 'unsafe' },
      { key: '/works/OL42W', title: 'Book', author_name: ['A', 'B'], first_publish_year: 1910, cover_i: 1 },
    ] });
  });
  const found = await openlibrary(query);
  assert.equal(found.length, 1);
  assert.equal(found[0].url, 'https://openlibrary.org/works/OL42W');
  assert.equal(found[0].author, 'A, B');
  assert.equal(found[0].year, '1910');
  assert.equal(found[0].image, 'https://covers.openlibrary.org/b/id/1-M.jpg');
  await assert.rejects(openlibrary(query), /1秒/);
});

test('Osaka isolates records from sort labels, limits rows and constructs archive links', async t => {
  const html = `<option>刊行年：昇順</option>
    <li><div class="sdw_search_resultListLink" onclick="moveDetail('0001-OSK1', 0)">
    <img onload="showImage(this, '0001-OSK1', 'a.jpg')">
    <h3><strong>中之島</strong>&nbsp;&amp; 橋</h3><p>刊行年： 昭和初期<br /></p></div></li>
    <li><div class="sdw_search_resultListLink" onclick="moveDetail('0001-OSK2', 1)">
    <h3>公園</h3></div></li>`;
  t.mock.method(globalThis,'fetch',async url => {
    assert.equal(new URL(url).searchParams.get('q'),'中之島 & 橋');
    return new Response(html);
  });
  const base = 'https://image.oml.city.osaka.lg.jp/da/';
  assert.deepEqual(await osaka('中之島 & 橋',1), [{
    source:'osaka', id:'0001-OSK1', title:'中之島 & 橋', year:'昭和初期',
    url:base+'detail?tilcod=0001-OSK1', image:base+'download/?id=0001-OSK1&size=listThumb&type=image&file=a.jpg',
  }]);
  const [,second] = await osaka('中之島 & 橋',2);
  assert.equal(second.image,undefined);
  assert.equal(second.year,undefined);
});

test('Osaka distinguishes empty results, changed markup and long queries', async t => {
  let html = '<strong class="sdw_errBoxMsg">検索キーワードを含む資料が見つかりませんでした。</strong>';
  t.mock.method(globalThis,'fetch',async () => new Response(html));
  assert.deepEqual(await osaka('abc',6),[]);
  html = '<html>maintenance</html>';
  await assert.rejects(osaka('abc',6),/形式/);
  await assert.rejects(osaka('あ'.repeat(51),6),/50文字/);
});
