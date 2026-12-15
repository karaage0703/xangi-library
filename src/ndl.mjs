const api = 'https://lab.ndl.go.jp/dl/api/';
const original = (pid, page) => 'https://dl.ndl.go.jp/pid/' + pid + (page ? '/' + page : '');
const iiif = (pid, page, region='full', width=1200) =>
  'https://dl.ndl.go.jp/api/iiif/' + pid + '/R' + String(page).padStart(7,'0') + '/' + region + '/' + width + ',/0/default.jpg';

async function get(path, params = {}) {
  const res = await fetch(api + path + '?' + new URLSearchParams(params), {
    signal: AbortSignal.timeout(12000), redirect: 'error'
  });
  if (!res.ok) throw new Error('NDL HTTP ' + res.status + '。次世代ライブラリーの収録範囲も確認してください');
  const json = await res.json();
  if (path.includes('search') && !Array.isArray(json.list)) throw new Error('NDLの応答形式が不明です');
  return json;
}
function excerpt(book) {
  return (book.highlights || []).join(' … ').replace(/<\/?em>/g,'').replaceAll('&#x2F;','/').slice(0,360);
}
export async function ndl(q, size, year) {
  const data = await get('book/search', {keyword:q, size, ...(year ? {'fc-publishyear':year} : {})});
  return data.list.slice(0,size).map(b => ({
    source:'ndl', id:b.id, title:[b.title,b.volume].filter(Boolean).join(' '),
    author:b.responsibility || '', year:b.publishyear || b.published || '',
    url:original(b.id), snippet:excerpt(b), pages:b.page
  }));
}
export async function illustrations(q, size) {
  const data = await get('illustration/searchbytext', {keyword2vec:q, size});
  return data.list.slice(0,size).map(i => ({
    source:'illustrations', id:i.id, pid:i.pid, page:i.page,
    title:'図版 ' + i.pid + ' ・ ' + i.page + 'コマ目', author:'', year:'',
    url:original(i.pid,i.page), image:iiif(i.pid,i.page,'pct:' + [i.x,i.y,i.w,i.h].join(','),480)
  }));
}
export async function pages(pid,q,size) {
  const data = await get('page/search', {'f-book':pid,'q-contents':q,size});
  return data.list.slice(0,size).map(p => ({
    pid, page:p.page, snippet:excerpt(p), url:original(pid,p.page), image:iiif(pid,p.page)
  }));
}
export async function readPage(pid,page) {
  const data = await get('page/' + pid + '_' + page);
  const ocr = data.contents || JSON.parse(data.coordjson || '[]').map(line=>line.contenttext).join('\n');
  return {pid,page,ocr,url:original(pid,page),image:iiif(pid,page)};
}
