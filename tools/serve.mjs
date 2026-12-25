// 本地静态服务，默认挂在子路径 /gift-gallery/ 下以模拟 GitHub Pages。用法：node tools/serve.mjs [端口]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), base = '/gift-gallery/', port = +process.argv[2] || 8123;
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
http.createServer((q, s) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (!p.startsWith(base)) { s.writeHead(p === '/' ? 302 : 404, { Location: base }); return s.end(); }
  let f = path.join(root, p.slice(base.length)); if (!f.startsWith(root)) { s.writeHead(403); return s.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); s.end(e ? 'not found' : d); });
}).listen(port, () => console.log(`http://localhost:${port}${base}`));
