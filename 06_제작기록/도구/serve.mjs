// 내 컴퓨터에서 열어 보기: node 06_제작기록/도구/serve.mjs [포트]  →  http://localhost:4180
//   /        작품 폴더
//   /tools/  이 폴더(그림 만들기 화면 등)
import http from 'node:http';
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TOOLS = path.dirname(fileURLToPath(import.meta.url)), APP = path.resolve(TOOLS, '../../01_작품_한획차이');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };

export const serve = (port) => new Promise((ok, fail) => {
  const server = http.createServer(async (req, res) => {
    try {
      const url = decodeURIComponent(new URL(req.url, 'http://x').pathname), tools = url.startsWith('/tools/');
      const root = tools ? TOOLS : APP;
      let file = path.join(root, tools ? url.slice(7) : url);
      if (file !== root && !file.startsWith(root + path.sep)) return res.writeHead(403).end();
      if ((await stat(file)).isDirectory()) { if (!url.endsWith('/')) return res.writeHead(301, { location: encodeURI(url) + '/' }).end(); file = path.join(file, 'index.html'); }
      const type = MIME[path.extname(file)] ?? 'application/octet-stream';
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': type + (/text|json|svg/.test(type) ? '; charset=utf-8' : ''), 'cache-control': 'no-store' }).end(body);
    } catch { res.writeHead(404, { 'content-type': 'text/plain' }).end('404'); }
  });
  server.once('error', fail).listen(port, '127.0.0.1', () => ok(server));
});
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) { const port = +(process.argv[2] ?? 4180); await serve(port); console.log(`http://localhost:${port}`); }
