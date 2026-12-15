import { crc32, inflateRawSync } from 'node:zlib';

const catalog = 'https://www.aozora.gr.jp/index_pages/list_person_all_extended_utf8.zip';

async function download(url, service, maxBytes) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'xangi-library/0.1' },
    signal: AbortSignal.timeout(12000),
    redirect: 'error',
  });
  if (!response.ok || !response.body) throw new Error(`${service} HTTP ${response.status}`);
  const chunks = [];
  let length = 0;
  for await (const chunk of response.body) {
    length += chunk.length;
    if (length > maxBytes) throw new Error(`${service} の応答が大きすぎます`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// The official archive has one deflated UTF-8 CSV member. No paths are extracted.
function unpack(zip) {
  if (zip.length < 30 || zip.readUInt32LE(0) !== 0x04034b50 || zip.readUInt16LE(8) !== 8)
    throw new Error('青空文庫のZIP形式を確認してください');
  const offset = 30 + zip.readUInt16LE(26) + zip.readUInt16LE(28);
  const raw = inflateRawSync(zip.subarray(offset), { maxOutputLength: 48 * 1024 ** 2 });
  if (zip.readUInt32LE(14) !== crc32(raw)) throw new Error('青空文庫のZIPが破損しています');
  return new TextDecoder('utf-8', { fatal: true }).decode(raw);
}

function* rows(csv) {
  const cell = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/y;
  let row = [];
  while (cell.lastIndex < csv.length) {
    const match = cell.exec(csv);
    if (!match) throw new Error('青空文庫のCSV形式を確認してください');
    row.push(match[1]?.replaceAll('""', '"') ?? match[2]);
    if (match[3] !== ',') {
      yield row;
      row = [];
    }
  }
}

const fold = value => value.normalize('NFKC').toLowerCase().replace(/\s/g, '');
const cardLink = value => /^https?:\/\/www\.aozora\.gr\.jp\/cards\/\d+\/(?:card\d+|files\/[\w-]+)\.html?$/.test(value)
  ? value.replace(/^http:/, 'https:') : undefined;

async function loadBooks() {
  const records = rows(unpack(await download(catalog, '青空文庫', 8 * 1024 ** 2)));
  const header = records.next().value ?? [];
  const fields = ['作品ID', '作品名', '作品名読み', '副題', '姓', '名', '役割フラグ', '初出', '図書カードURL', 'XHTML/HTMLファイルURL'];
  const indexes = fields.map(field => header.indexOf(field));
  if (indexes.includes(-1)) throw new Error('青空文庫の目録の列が変わりました');
  const books = new Map();
  for (const row of records) {
    const [id, title, reading, subtitle, last, first, role, firstPrint, card, text] = indexes.map(i => row[i] ?? '');
    const url = cardLink(card);
    if (!id || !title || !url) continue;
    const author = [last, first].filter(Boolean).join(' ');
    const book = books.get(id) ?? {
      item: {
        source: 'aozora', id, title: subtitle ? title + '　' + subtitle : title,
        author: '', year: firstPrint.match(/\d{4}/)?.[0] ?? '', url, textUrl: cardLink(text),
      },
      index: [title, subtitle, reading].map(fold),
    };
    if (role === '著者' && author) book.item.author = [book.item.author, author].filter(Boolean).join('、');
    book.index.push(fold(author));
    books.set(id, book);
  }
  if (!books.size) throw new Error('青空文庫の目録を読み取れませんでした');
  return [...books.values()];
}

let booksPromise;
let expiresAt = 0;

export async function aozora(q, limit = 10) {
  if (!booksPromise || Date.now() >= expiresAt) {
    expiresAt = Date.now() + 86400000;
    booksPromise = loadBooks().catch(error => {
      booksPromise = undefined;
      throw error;
    });
  }
  const query = fold(q);
  const matches = (await booksPromise).filter(book => book.index.some(field => field.includes(query)));
  const score = ({ index }) => index[0] === query ? 0 : index[0].startsWith(query) ? 1 : 2;
  return matches.sort((a, b) => score(a) - score(b)).slice(0, limit).map(book => ({ ...book.item }));
}

let nextRequest = 0;
export async function openlibrary(q, limit = 10) {
  if ([...q].length < 3) throw new Error('検索語は3文字以上で指定してください');
  if (Date.now() < nextRequest) throw new Error('Open Library の検索は1秒以上あけてください');
  nextRequest = Date.now() + 1000;
  const params = new URLSearchParams({ q, limit: String(limit) });
  const data = JSON.parse((await download('https://openlibrary.org/search.json?' + params, 'Open Library', 4 * 1024 ** 2)).toString());
  if (!Array.isArray(data?.docs)) throw new Error('Open Library の応答形式を確認してください');
  return data.docs.flatMap(doc => {
    const id = typeof doc?.key === 'string' && doc.key.match(/^(?:\/works\/)?(OL\d+W)$/)?.[1];
    if (!id || typeof doc.title !== 'string') return [];
    return [{
      source: 'openlibrary', id, title: doc.title,
      author: Array.isArray(doc.author_name) ? doc.author_name.filter(x => typeof x === 'string').join(', ') : '',
      year: Number.isInteger(doc.first_publish_year) ? String(doc.first_publish_year) : '',
      url: 'https://openlibrary.org/works/' + id,
      image: Number.isSafeInteger(doc.cover_i) && doc.cover_i > 0
        ? 'https://covers.openlibrary.org/b/id/' + doc.cover_i + '-M.jpg' : undefined,
    }];
  }).slice(0, limit);
}

const archive = 'https://image.oml.city.osaka.lg.jp/da/';
const entities = {amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", nbsp:' '};
function archiveText(html) {
  return html.replace(/<[^>]*>/g, '').replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi,
    (_, key) => key.startsWith('#') ? String.fromCodePoint(Number(key.slice(1).replace(/^x/i,'0x'))) : entities[key.toLowerCase()])
    .replace(/\s+/g, ' ').trim();
}

export async function osaka(q, limit) {
  if (q.length > 50) throw new Error('大阪市立図書館の検索語は50文字以内です');
  const url = archive + 'result_s?' + new URLSearchParams({q});
  const html = (await download(url, '大阪市立図書館', 2 * 1024 * 1024)).toString('utf8');
  if (/class="sdw_errBoxMsg">\s*検索キーワードを含む資料が見つかりませんでした/.test(html)) return [];

  // Read only the first results page. Rebuild links from validated identifiers.
  const items = [];
  for (const block of html.split('sdw_search_resultListLink').slice(1)) {
    const row = block.split('</li>', 1)[0];
    const id = row.match(/moveDetail\('([\w-]+)',/)?.[1];
    const title = archiveText(row.match(/<h3>([\s\S]*?)<\/h3>/)?.[1] ?? '');
    if (!id || !title) throw new Error('大阪市立図書館の資料を読み取れません');
    const item = {source:'osaka', id, title, url:archive + 'detail?tilcod=' + id};
    const year = row.match(/刊行年：([\s\S]*?)<br\s*\/?>/);
    if (year) item.year = archiveText(year[1]);
    const thumb = row.match(/showImage\(this,\s*'([\w-]+)',\s*'([\w-]+\.jpg)'\)/i);
    if (thumb?.[1] === id) item.image = archive + 'download/?id=' + id + '&size=listThumb&type=image&file=' + thumb[2];
    items.push(item);
    if (items.length === limit) break;
  }
  if (!items.length) throw new Error('大阪市立図書館の検索結果の形式を確認してください');
  return items;
}
