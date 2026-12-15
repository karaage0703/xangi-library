// Accept only thumbnail paths produced by the search adapters.
const ndl = /^https:\/\/dl\.ndl\.go\.jp\/api\/iiif\/\d{1,12}\/R\d{7}\/pct:\d{1,3}(?:\.\d{1,8})?(?:,\d{1,3}(?:\.\d{1,8})?){3}\/480,\/0\/default\.jpg$/;
const cover = /^https:\/\/covers\.openlibrary\.org\/b\/id\/\d{1,16}-M\.jpg$/;

const osaka = /^https:\/\/image\.oml\.city\.osaka\.lg\.jp\/da\/download\/\?id=[\w-]{1,64}&size=listThumb&type=image&file=[\w-]{1,80}\.[jJ][pP][gG]$/;
export async function thumbnail(url, send) {
  if (!ndl.test(url) && !cover.test(url) && !osaka.test(url)) return send(400,{error:'Invalid thumbnail'});
  const response = await fetch(url,{redirect:'error',signal:AbortSignal.timeout(12000)});
  if (!response.ok || response.headers.get('content-type')?.split(';')[0] !== 'image/jpeg')
    return send(502,{error:'Image unavailable'});
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 2 * 1024 * 1024) throw new Error('Thumbnail too large');
    chunks.push(chunk);
  }
  return send(200,Buffer.concat(chunks),'image/jpeg');
}
