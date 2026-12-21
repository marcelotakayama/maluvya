/**
 * Proxy de desenvolvimento para o BFF de auth na web.
 *
 *   npm run auth-web            porta 54329 (só em 127.0.0.1)
 *
 * Por quê: o gateway (Kong) do Supabase local responde o preflight e troca o
 * Access-Control-Allow-Origin por "*", e o navegador recusa "*" em chamada com
 * cookie. Este proxy repassa /functions/v1/auth/* para o Supabase local e
 * devolve o CORS certo (origem exata + credentials). O caminho é o mesmo, então
 * o Path dos cookies continua valendo. A função continua checando o Origin.
 *
 * Só para dev. No Supabase hospedado a função controla o próprio CORS; na
 * produção o BFF fica em api.<dominio> (decisoes.md).
 * No app: EXPO_PUBLIC_CONTA_API_WEB=http://localhost:54329/functions/v1/auth
 * Usa só node:http (o Smart App Control bloqueia binários de servidores do npm).
 */
import { createServer, request } from 'node:http';

const PORTA = Number(process.env.PORTA ?? 54329);
const DESTINO = new URL(process.env.SUPABASE_LOCAL ?? 'http://127.0.0.1:54321');
const ORIGENS = (process.env.MALUVYA_ORIGENS ?? 'http://localhost:8081').split(',').map((o) => o.trim());
const PREFIXO = '/functions/v1/auth';

function cors(origem: string | undefined): Record<string, string> {
  if (!origem || !ORIGENS.includes(origem)) return { Vary: 'Origin' };
  return {
    'Access-Control-Allow-Origin': origem,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

createServer((req, res) => {
  const origem = req.headers.origin;
  const url = req.url ?? '/';
  if (url !== PREFIXO && !url.startsWith(`${PREFIXO}/`)) {
    res.writeHead(404).end();
    return;
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(origem && ORIGENS.includes(origem) ? 204 : 403, cors(origem)).end();
    return;
  }

  const cabecalhos = { ...req.headers, host: DESTINO.host };
  const ida = request(
    { hostname: DESTINO.hostname, port: DESTINO.port, path: url, method: req.method, headers: cabecalhos },
    (volta) => {
      const h: Record<string, string | string[]> = {};
      for (const [k, v] of Object.entries(volta.headers)) {
        if (v !== undefined && !k.startsWith('access-control-') && k !== 'vary') h[k] = v;
      }
      res.writeHead(volta.statusCode ?? 502, { ...h, ...cors(origem) });
      volta.pipe(res);
    },
  );
  ida.on('error', () => {
    if (!res.headersSent) res.writeHead(502, cors(origem));
    res.end(JSON.stringify({ erro: 'sem_conexao' }));
    console.error('Supabase local fora do ar? Rode npm run db:start.');
  });
  req.pipe(ida);
}).listen(PORTA, '127.0.0.1', () => {
  console.log(`Proxy do BFF de auth em http://localhost:${PORTA}${PREFIXO} -> ${DESTINO.origin}`);
  console.log(`Origens aceitas: ${ORIGENS.join(', ')}`);
});
