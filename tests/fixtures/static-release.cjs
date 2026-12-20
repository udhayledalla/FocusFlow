/* A strict loopback fixture for the shipped static files and declared headers.
   Host CDN, TLS, and reserved-file behavior still need operator preflight. */
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const publicDir = path.resolve(__dirname, '../../production');
const files = new Map([
 ['/', 'index.html'],
 ['/index.html', 'index.html'],
 ['/welcome.html', 'welcome.html'],
 ['/404.html', '404.html'],
 ['/api/foundation', 'api/foundation'],
]);
const rules = new Map();
let route;
for (const line of fs.readFileSync(path.join(publicDir, '_headers'), 'utf8').split('\n')) {
 if (!line.trim()) continue;
 if (line.startsWith('/')) {
  route = new Map();
  rules.set(line.trim(), route);
 } else {
  const at = line.indexOf(':');
  route.set(line.slice(0, at).trim(), line.slice(at + 1).trim());
 }
}

async function startStaticRelease() {
 const server = http.createServer((request, response) => {
  const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
  for (const [name, value] of [...rules.get('/*'), ...rules.get(pathname) || []]) {
   response.setHeader(name, value);
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
   response.writeHead(405, { Allow: 'GET, HEAD' });
   response.end();
   return;
  }
  const file = files.get(pathname);
  if (!response.hasHeader('Content-Type')) response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.writeHead(file ? 200 : 404);
  response.end(request.method === 'HEAD' ? undefined : fs.readFileSync(path.join(publicDir, file || '404.html')));
 });
 await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
 return { origin: 'http://127.0.0.1:' + server.address().port, close: () => new Promise(resolve => server.close(resolve)) };
}

module.exports = { startStaticRelease, publicDir };
