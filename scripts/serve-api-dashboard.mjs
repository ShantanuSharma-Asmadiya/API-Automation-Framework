import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const port = 4177;
const rootDir = path.resolve('api-test-results/dashboard');
const pidFile = path.join(rootDir, 'server.pid');

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

fs.mkdirSync(rootDir, { recursive: true });
fs.writeFileSync(pidFile, String(process.pid), 'utf-8');

const server = http.createServer((req, res) => {
  const requestPath = req.url === '/' ? '/index.html' : req.url || '/index.html';
  const safePath = path.normalize(requestPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(rootDir, safePath);

  if (!filePath.startsWith(rootDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const extension = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': contentTypes[extension] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, () => {
  console.log(`API dashboard available at http://127.0.0.1:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM', 'exit']) {
  process.on(signal, () => {
    if (fs.existsSync(pidFile)) {
      fs.rmSync(pidFile, { force: true });
    }
  });
}
