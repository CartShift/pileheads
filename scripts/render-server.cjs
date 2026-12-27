'use strict';

// Node adapter for the Vercel-compatible PILEHEADS multiplayer function.
// Keeps the existing same-origin API, room protocol and Neon database.
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const { stat, readFile } = require('node:fs/promises');
const Compression=require('./static-compression.cjs');
const roomHandler = require('../api/pilehead.js');
const growthHandler = require('../api/growth.js');
const marketingHandler = require('../api/marketing.js');
const playerHandler = require('../api/player.js');
const accountHandler = require('../api/account.js');
const accountCallback = require('../api/account/callback.js');
const facebookConnect = require('../api/account/facebook.js');
const matchmakingHandler = require('../api/matchmaking.js');
const { attachRealtime } = require('./realtime-hub.cjs');
let liveHub = null;

const root = path.resolve(__dirname, '../vercel-static');
const port = Number(process.env.PORT || 10000);
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.webmanifest': 'application/manifest+json'
};

function respond(res, status, data, type = 'text/plain; charset=utf-8') {
  res.statusCode = status;
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', 'no-store');
  res.end(data);
}

async function serveRawMarketing(req,res,handler) {
  res.status=function(status){this.statusCode=status;return this;};
  res.json=function(value){this.setHeader('Content-Type','application/json; charset=utf-8');this.end(JSON.stringify(value));return this;};
  await handler(req,res);
}
async function serveApi(req, res, url, handler = roomHandler) {
  req.query = Object.fromEntries(url.searchParams.entries());
  // Vercel provides res.status().json(); preserve that interface here.
  res.status = function (status) { this.statusCode = status; return this; };
  res.json = function (value) {
    // Only notify peers after the authoritative database response succeeded.
    if(handler===roomHandler&&value?.ok&&value.code&&liveHub){
      const action=typeof req.body==='string'?(()=>{try{return JSON.parse(req.body)?.action}catch{return null}})():null;
      if(value.reaction)liveHub.pushReaction(value.code,value.reaction);
      // Every successful authoritative room view can reveal a newly
      // committed revision (including deadline settlement on a state read).
      // The hub suppresses duplicates; only join needs a same-revision refresh.
      else if(Number.isInteger(value.revision))
       liveHub.pushRevision(value.code,value.revision,action==='join');
    }
    this.end(JSON.stringify(value)); return this;
  };

  if (req.method === 'POST') {
    let body = '';
    for await (const chunk of req) {
      body += chunk.toString('utf8');
      if (Buffer.byteLength(body) > 4096) {
        respond(res, 413, JSON.stringify({ ok: false, error: 'too_large' }), 'application/json; charset=utf-8');
        return;
      }
    }
    req.body = body; // Existing handler parses and validates it.
  }
  await handler(req, res);
}

async function serveFile(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return respond(res, 405, 'Method Not Allowed');
  }
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); }
  catch { return respond(res, 400, 'Bad Request'); }
  if (pathname === '/') pathname = '/index.html';
  // Next.js is statically exported. Map friendly routes to real files;
  // Preserve old bookmarks and invitation query parameters, not the old UI.
  if (['/pilehead','/pilehead/','/pilehead/index.html'].includes(pathname)) {
    res.statusCode = 308;
    res.setHeader('Location', '/play' + url.search);
    res.setHeader('Cache-Control', 'no-cache');
    return res.end();
  }
  if (pathname === '/play' || pathname === '/play/') pathname = '/play.html';
  else if (pathname === '/challenge' || pathname === '/challenge/') pathname = '/challenge.html';
  else if (pathname === '/stack' || pathname === '/stack/') pathname = '/stack.html';
  else if (['/growth','/growth/','/deck-updates','/deck-updates/','/how-to-play','/how-to-play/','/deck','/deck/','/shop','/shop/','/commerce-admin','/commerce-admin/','/control-center','/control-center/','/profile','/profile/','/quick-play','/quick-play/','/privacy','/privacy/','/terms','/terms/','/impressum','/impressum/','/strategy','/strategy/','/guides/shithead-vs-pileheads','/guides/shithead-vs-pileheads/','/pilehead/print','/pilehead/print/','/pilehead/playtest','/pilehead/playtest/','/pilehead/endgame-lab','/pilehead/endgame-lab/','/pilehead/gallery','/pilehead/gallery/'].includes(pathname)) pathname = pathname.replace(/\/$/,'') + '.html';
  if (pathname.includes('\0') || pathname.includes('\\')) return respond(res, 400, 'Bad Request');

  const filename = path.resolve(root, '.' + pathname);
  if (!filename.startsWith(root + path.sep)) return respond(res, 403, 'Forbidden');

  let info;
  try { info = await stat(filename); }
  catch (e) {
    if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return respond(res, 404, 'Not Found');
    throw e;
  }
  if (!info.isFile()) return respond(res, 404, 'Not Found');

  res.statusCode = 200;
  if (path.extname(filename) === '.html' && /(?:^|\.)onrender\.com(?::\d+)?$/i.test(req.headers.host || '')) res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Content-Type', contentTypes[path.extname(filename).toLowerCase()] || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', pathname === '/challenge.html' ? 'no-referrer' : 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', "frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
  const nextFingerprint = pathname.startsWith('/_next/static/');
  const routePayload = path.extname(filename) === '.txt';
  res.setHeader('Cache-Control', ['/pwa-sw.js','/manifest.webmanifest'].includes(pathname) ? 'no-cache' : nextFingerprint ? 'public, max-age=31536000, immutable'
    : path.extname(filename) === '.html' || routePayload ? 'no-cache'
    : 'public, max-age=3600');
  if(process.env.PILEHEAD_STATIC_COMPRESSION==='1'&&Compression.eligible(filename,info.size)){
    res.setHeader('Vary','Accept-Encoding');
    const kind=Compression.encoding(req.headers['accept-encoding']);
    if(kind){
      // Bound allocation and use async compression only for public build files.
      const bytes=await readFile(filename);
      const encoded=await Compression.encode(bytes,kind);
      res.setHeader('Content-Encoding',kind);
      res.setHeader('Content-Length',encoded.length);
      return res.end(req.method==='HEAD'?undefined:encoded);
    }
  }
  res.setHeader('Content-Length',info.size);
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(filename)
    .on('error', () => { if (!res.headersSent) respond(res, 500, 'Internal Server Error'); else res.destroy(); })
    .pipe(res);
}

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  res.once('finish', () => {
    const duration = Date.now() - started;
    // Diagnose slow/failing room requests without logging room codes, names, tokens or IPs.
    if (duration > 1000 || res.statusCode >= 500) {
      const route = (req.url || '').split('?')[0] === '/api/pilehead' ? '/api/pilehead' : 'static-or-health';
      console.warn(JSON.stringify({ event: 'stack_http_slow_or_failed', route, status: res.statusCode, durationMs: duration }));
    }
  });
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname === '/livez') respond(res, 200, JSON.stringify({ ok: true, service: 'stack', websocket: Boolean(liveHub), commit: process.env.RENDER_GIT_COMMIT || null }), 'application/json; charset=utf-8');
    else if (url.pathname === '/readyz') {
      // Existing DB-aware API health check, not just an HTTP process liveness check.
      url.searchParams.set('health', '1');
      await serveApi(req, res, url);
    }
    else if (url.pathname === '/api/pilehead') await serveApi(req, res, url);
    else if (url.pathname === '/api/growth') await serveApi(req, res, url, growthHandler);
    else if (url.pathname === '/api/marketing') await serveRawMarketing(req,res,marketingHandler);
    else if (url.pathname === '/api/player') await serveApi(req, res, url, playerHandler);
    else if (url.pathname === '/api/account') await serveApi(req, res, url, accountHandler);
    else if (url.pathname === '/api/account/facebook') await serveApi(req, res, url, facebookConnect);
    else if (url.pathname === '/api/account/callback') await serveApi(req, res, url, accountCallback);
    else if (url.pathname === '/api/matchmaking') await serveApi(req, res, url, matchmakingHandler);
    else await serveFile(req, res, url);
  } catch (error) {
    console.error('PILEHEADS request failed');
    if (!res.headersSent) respond(res, 500, 'Internal Server Error');
    else res.destroy();
  }
});
liveHub=attachRealtime(server,roomHandler);
// Opt-in persistent runtime only. Never start a session in a Vercel function.
const roomListener=require('./realtime-db-listener.cjs').startRoomListener({
 url:process.env.PILEHEAD_REALTIME_DIRECT_URL,
 onRoom:liveHub.signalRoom,onReady:liveHub.signalAll
});
server.listen(port, '0.0.0.0', () => console.log(`PILEHEADS listening on port ${port} with WebSocket rooms`));
process.once('SIGTERM',()=>{
 roomListener.stop();liveHub.shutdown();
 server.close(()=>process.exit(0));
 const limit=setTimeout(()=>process.exit(0),25000);
 limit.unref?.();
});
