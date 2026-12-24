// Serve o site exportado como a hospedagem faria: com os cabeçalhos de `_headers`, inclusive a CSP.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.ttf': 'font/ttf',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
};

function cabecalhosDe(pasta) {
  const linhas = readFileSync(path.join(pasta, '_headers'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => /^ +[\w-]+:/.test(l));
  const h = Object.fromEntries(linhas.map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
  // Só faz sentido com https; em localhost, o navegador guardaria a regra para sempre.
  delete h['Strict-Transport-Security'];
  return h;
}

/** Sobe o site na porta e devolve o servidor. */
export function servir(pasta, porta) {
  const cabecalhos = cabecalhosDe(pasta);
  const servidor = http.createServer((req, res) => {
    const caminho = path.join(pasta, path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    const arquivo = [caminho, `${caminho}.html`, path.join(caminho, 'index.html')].find(
      (f) => f.startsWith(pasta) && existsSync(f) && statSync(f).isFile(),
    );
    if (!arquivo) return res.writeHead(404, cabecalhos).end();
    res.writeHead(200, { ...cabecalhos, 'Content-Type': TIPOS[path.extname(arquivo)] ?? 'application/octet-stream' });
    createReadStream(arquivo).pipe(res);
  });
  return new Promise((ok) => servidor.listen(porta, () => ok(servidor)));
}
