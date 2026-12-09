import http from 'node:http';
import { readFile } from 'node:fs/promises';
const files = { '/': ['index.html', 'text/html'], '/src/app.js': ['src/app.js', 'text/javascript'], '/src/data.js': ['src/data.js', 'text/javascript'], '/src/styles.css': ['src/styles.css', 'text/css'] };
files['/vendor/bootstrap-5.3.8.min.css'] = ['vendor/bootstrap-5.3.8.min.css', 'text/css'];
const server = http.createServer(async (req, res) => {
  const file = files[new URL(req.url, 'http://localhost').pathname];
  if (!file) { res.writeHead(404); res.end('Nicht gefunden'); return; }
  try { res.writeHead(200, { 'Content-Type': `${file[1]}; charset=utf-8` }); res.end(await readFile(new URL(file[0], import.meta.url))); }
  catch { res.writeHead(500); res.end('Datei konnte nicht geladen werden'); }
});
server.listen(Number(process.env.PORT || 5173), '127.0.0.1', () => console.log(`VereinsCockpit: http://localhost:${server.address().port}`));
