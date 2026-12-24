import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { nomeDoErro } from '../../../aplicacao/log.ts';
import type { Observador } from './observacao.ts';

/**
 * Cabeçalho com o endereço da conexão. É sempre sobrescrito aqui, então o cliente
 * não consegue forjá-lo; é o padrão de `cabecalhoIp` quando não há hospedagem na frente.
 */
export const CABECALHO_IP_REMOTO = 'x-maluvya-ip-remoto';

type Api = (req: Request) => Promise<Response>;

/** Para o erro que um pedido abortado ainda pode emitir depois de cancelado. */
export const ignorar = (): void => {};

/** O que `corpoDe` usa de um IncomingMessage (facilita testar com um emissor qualquer). */
type Fonte = Pick<IncomingMessage, 'on' | 'pause' | 'resume' | 'removeAllListeners'>;

/**
 * Corpo do pedido como ReadableStream, com pressão de volta e cancelamento seguro.
 * Não usa `Readable.toWeb`: nele, cancelar a leitura (corpo acima do limite) e receber
 * mais dados derruba o processo com ERR_INVALID_STATE. Aqui, cancelar solta os ouvintes
 * e descarta o resto, então nada mais chega ao stream.
 */
export function corpoDe(req: Fonte): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(c) {
      req.on('data', (pedaco: Buffer) => {
        c.enqueue(new Uint8Array(pedaco));
        if ((c.desiredSize ?? 0) <= 0) req.pause();
      });
      req.on('end', () => c.close());
      req.on('error', (e: Error) => c.error(e));
    },
    pull() {
      req.resume();
    },
    cancel() {
      req.removeAllListeners('data');
      req.removeAllListeners('end');
      req.removeAllListeners('error');
      req.on('error', ignorar);
      // Descarta o resto sem guardar; a resposta (ex.: 413) ainda sai. O requestTimeout
      // do servidor corta quem mandar dados para sempre.
      req.resume();
    },
  });
}

/** Pedido do node:http -> Request da Web API (o que o roteador entende). */
export function paraRequest(req: IncomingMessage): Request {
  const h = new Headers();
  for (const [nome, valor] of Object.entries(req.headers)) {
    if (Array.isArray(valor)) for (const v of valor) h.append(nome, v);
    else if (valor !== undefined) h.set(nome, valor);
  }
  h.set(CABECALHO_IP_REMOTO, req.socket.remoteAddress ?? '');
  const comCorpo = req.method !== 'GET' && req.method !== 'HEAD';
  // A URL base é fixa: o cabeçalho Host vem do cliente e não decide nada aqui.
  return new Request(new URL(req.url ?? '/', 'http://localhost'), {
    method: req.method,
    headers: h,
    body: comCorpo ? corpoDe(req) : undefined,
    duplex: 'half',
  } as RequestInit);
}

/** Response da Web API -> resposta do node:http, com cada Set-Cookie separado. */
export async function escreverResposta(res: ServerResponse, r: Response): Promise<void> {
  res.statusCode = r.status;
  r.headers.forEach((valor, nome) => {
    if (nome !== 'set-cookie') res.setHeader(nome, valor);
  });
  const cookies = r.headers.getSetCookie();
  if (cookies.length) res.setHeader('Set-Cookie', cookies);
  res.end(r.body ? Buffer.from(await r.arrayBuffer()) : undefined);
}

/** Servidor HTTP do backend. Erro que escapar da API vira 500 sem corpo, com só o nome no log. */
export function criarServidor(api: Api, observador?: Pick<Observador, 'acompanhar'>): Server {
  return createServer({ requestTimeout: 15_000 }, async (req, res) => {
    try {
      const pedido = paraRequest(req);
      const responder = () => api(pedido);
      await escreverResposta(
        res,
        await (observador ? observador.acompanhar(pedido.method, new URL(pedido.url).pathname, responder) : responder()),
      );
    } catch (e) {
      console.error('servidor: erro inesperado', nomeDoErro(e));
      if (!res.headersSent) res.statusCode = 500;
      res.end();
    }
  });
}
