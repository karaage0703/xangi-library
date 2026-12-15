import {thumbnail} from './images.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { ndl, illustrations, pages, readPage } from './ndl.mjs';
import { aozora, openlibrary, osaka } from './foreign.mjs';

const books = {ndl, aozora, openlibrary, osaka};
const providers = {...books, illustrations};
export async function search(q, source, limit, year) {
  const names = source === 'all' ? Object.keys(books) : [source];
  const results = await Promise.allSettled(names.map(name => providers[name](q,limit,year)));
  const errors = [], items = [];
  results.forEach((result,i) => {
    if (result.status === 'fulfilled') items.push(...result.value);
    else errors.push({source:names[i],message:result.reason.message});
  });
  return {items, errors};
}

export async function createExtensionServer({root,token}) {
  if (!token) throw new Error('Missing extension token');
  const html = await readFile(new URL('ui/index.html',root));
  const server = createServer(async (req,res) => {
    function send(status, data, type='application/json') {
      res.writeHead(status, {'Content-Type':type === 'image/jpeg' ? type : type+'; charset=utf-8','Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
      res.end(type === 'application/json' ? JSON.stringify(data) : data);
    }
    if (req.headers.authorization !== 'Bearer '+token) return send(401,{error:'Unauthorized'});
    if (req.method !== 'GET') return send(405,{error:'GET only'});
    try {
      const {pathname,searchParams:p} = new URL(req.url,'http://localhost');
      if (pathname === '/thumbnail') return await thumbnail(p.get('url'),send);
      if (pathname === '/health') return send(200,{ready:true});
      if (['/','/ui','/ui/'].includes(pathname)) return send(200,html,'text/html');
      const q = p.get('q')?.trim(), source = p.get('source') ?? 'all';
      const pid = p.get('pid'), page = p.get('page'), year = p.get('year');
      const limit = Number(p.get('limit') ?? 6);
      if (!Number.isInteger(limit) || limit < 1 || limit > 20) return send(400,{error:'limit: 1–20'});
      if (['/page','/pages'].includes(pathname) && !/^[1-9]\d{0,11}$/.test(pid)) return send(400,{error:'Invalid pid'});
      if (pathname === '/page') {
        if (!/^[1-9]\d{0,6}$/.test(page)) return send(400,{error:'Invalid page'});
        return send(200,await readPage(pid,Number(page)));
      }
      if (!['/pages','/search'].includes(pathname)) return send(404,{error:'Not found'});
      if (!q || q.length > 120) return send(400,{error:'q: 1–120'});
      if (pathname === '/pages') return send(200,{items:await pages(pid,q,limit)});
      if (source !== 'all' && !Object.hasOwn(providers,source)) return send(400,{error:'Invalid source'});
      if (year !== null && (source !== 'ndl' || !/^\d{4}$/.test(year))) return send(400,{error:'year: NDL only, YYYY'});
      const result = await search(q,source,limit,year);
      send(result.errors.length === (source === 'all' ? Object.keys(books).length : 1) ? 502 : 200,result);
    } catch (error) {
      send(502,{error:error.message});
    }
  });
  return {server,close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})};
}
