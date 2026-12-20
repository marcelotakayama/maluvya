/**
 * Servidor local das imagens geradas, para testar o app buscando imagens por HTTP
 * (o mesmo caminho que um domínio próprio vai usar no futuro), sem domínio nem CDN.
 *
 *   npm run servir-imagens            porta 8787
 *   PORTA=9000 npm run servir-imagens
 *
 * No app: EXPO_PUBLIC_IMAGENS_URL=http://<ip-do-pc>:8787 (ver app/.env.example).
 * Usa só node:http (o Smart App Control bloqueia binários de servidores do npm).
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { GENERATED_IMAGES } from './config.ts';

const PORTA = Number(process.env.PORTA ?? 8787);
const NOME_VALIDO = /^[a-z0-9-]+-(card|full)\.[0-9a-f]{8}\.webp$/;

createServer((req, res) => {
  const nome = decodeURIComponent((req.url ?? '/').split('?')[0]!.replace(/^\/+/, ''));
  const arquivo = path.join(GENERATED_IMAGES, nome);
  if (!NOME_VALIDO.test(nome) || !existsSync(arquivo)) {
    res.writeHead(404).end();
    console.log(`404 ${nome}`);
    return;
  }
  res.writeHead(200, {
    'Content-Type': 'image/webp',
    'Content-Length': statSync(arquivo).size,
    // Mesmo cabeçalho que o CDN deve mandar: o nome muda quando o conteúdo muda.
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Access-Control-Allow-Origin': '*',
  });
  createReadStream(arquivo).pipe(res);
  console.log(`200 ${nome}`);
}).listen(PORTA, () => {
  const ips = Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => i!.address);
  console.log(`Imagens de ${GENERATED_IMAGES}`);
  for (const ip of ['localhost', ...ips]) console.log(`  EXPO_PUBLIC_IMAGENS_URL=http://${ip}:${PORTA}`);
});
