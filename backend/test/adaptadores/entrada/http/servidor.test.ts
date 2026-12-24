// O servidor node:http de verdade, numa porta livre, com uma API falsa por trás.
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { CABECALHO_IP_REMOTO, corpoDe, criarServidor, ignorar } from '../../../../src/adaptadores/entrada/http/servidor.ts';
import { capturarLog } from '../../../support/fakes.ts';

type Visto = { metodo: string; url: string; ip: string | null; host: string | null; corpo: string; multi: string | null };

let visto: Visto | null = null;
let responder: (req: Request) => Promise<Response> = async () => new Response(null, { status: 204 });
let servidor: Server;
let base = '';

before(async () => {
  servidor = criarServidor(async (req) => {
    visto = {
      metodo: req.method,
      url: req.url,
      ip: req.headers.get(CABECALHO_IP_REMOTO),
      host: req.headers.get('host'),
      // 'x-nao-ler' deixa o corpo para a API do teste ler do jeito dela.
      corpo: req.body && !req.headers.has('x-nao-ler') ? await req.text() : '',
      multi: req.headers.get('x-multi'),
    };
    return responder(req);
  });
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
  const a = servidor.address();
  base = `http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}`;
});

after(() => new Promise<void>((ok) => servidor.close(() => ok())));

describe('criarServidor/1 · pedido', () => {
  it('entrega método, caminho com query e corpo à API', async () => {
    await fetch(`${base}/contas/entrar?x=1`, { method: 'POST', body: '{"a":1}', headers: { 'Content-Type': 'application/json' } });
    assert.equal(visto?.metodo, 'POST');
    assert.equal(visto?.url, 'http://localhost/contas/entrar?x=1');
    assert.equal(visto?.corpo, '{"a":1}');
  });

  it('GET não tem corpo', async () => {
    await fetch(`${base}/contas/sessao`);
    assert.equal(visto?.corpo, '');
  });

  it('o IP vem da conexão e o cliente não consegue forjá-lo', async () => {
    await fetch(`${base}/`, { headers: { [CABECALHO_IP_REMOTO]: '6.6.6.6' } });
    assert.equal(visto?.ip, '127.0.0.1');
  });

  it('o Host do cliente não muda a URL que a API vê', async () => {
    await fetch(`${base}/x`, { headers: { Host: 'malicioso.example' } });
    assert.equal(visto?.url, 'http://localhost/x');
  });
});

describe('criarServidor/1 · resposta', () => {
  it('devolve status, cabeçalhos e corpo da API', async () => {
    responder = async () => new Response('{"ok":true}', { status: 201, headers: { 'Content-Type': 'application/json', 'X-Teste': 'sim' } });
    const r = await fetch(`${base}/`);
    assert.equal(r.status, 201);
    assert.equal(r.headers.get('x-teste'), 'sim');
    assert.deepEqual(await r.json(), { ok: true });
  });

  it('cada Set-Cookie vai separado', async () => {
    responder = async () => {
      const h = new Headers();
      h.append('Set-Cookie', 'a=1; HttpOnly');
      h.append('Set-Cookie', 'b=2; HttpOnly');
      return new Response(null, { status: 200, headers: h });
    };
    assert.deepEqual((await fetch(`${base}/`)).headers.getSetCookie(), ['a=1; HttpOnly', 'b=2; HttpOnly']);
  });

  it('resposta sem corpo termina vazia', async () => {
    responder = async () => new Response(null, { status: 204 });
    const r = await fetch(`${base}/`);
    assert.equal(r.status, 204);
    assert.equal(await r.text(), '');
  });

  it('erro que escapa da API vira 500 sem corpo, com só o nome no log', async () => {
    responder = async () => Promise.reject(new SyntaxError('segredo'));
    let r: Response | undefined;
    const log = await capturarLog(async () => (r = await fetch(`${base}/`)));
    assert.equal(r?.status, 500);
    assert.equal(await r?.text(), '');
    assert.deepEqual(log, [['servidor: erro inesperado', 'SyntaxError']]);
  });

  it('erro depois de começar a responder só encerra a conexão', async () => {
    responder = async () =>
      new Response(
        new ReadableStream({
          pull(c) {
            c.error(new TypeError('quebrou no meio'));
          },
        }),
        { status: 200 },
      );
    const log = await capturarLog(async () => {
      await fetch(`${base}/`)
        .then((r) => r.text())
        .catch(() => null);
    });
    assert.deepEqual(log, [['servidor: erro inesperado', 'TypeError']]);
  });
});

describe('criarServidor/1 · cabeçalhos repetidos', () => {
  it('cabeçalho que chega em várias linhas é repassado inteiro', async () => {
    responder = async () => new Response(null, { status: 204 });
    const { request } = await import('node:http');
    await new Promise<void>((ok, erro) => {
      const req = request(`${base}/`, { headers: { 'x-multi': ['um', 'dois'] } }, (res) => {
        res.resume();
        res.on('end', ok);
      });
      req.on('error', erro);
      req.end();
    });
    assert.equal(visto?.multi, 'um, dois');
  });
});

describe('criarServidor/1 · corpo grande', () => {
  it('a API parar de ler no meio não derruba o servidor', async () => {
    responder = async (req) => {
      const leitor = req.body!.getReader();
      await leitor.read();
      await leitor.cancel();
      return new Response(null, { status: 413 });
    };
    let status = 0;
    visto = null;
    const pedacos = new ReadableStream({
      async start(c) {
        for (let i = 0; i < 50; i++) {
          c.enqueue(new TextEncoder().encode(' '.repeat(16 * 1024)));
          await new Promise((ok) => setTimeout(ok, 1));
        }
        c.close();
      },
    });
    status = (await fetch(`${base}/`, { method: 'POST', body: pedacos, duplex: 'half', headers: { 'x-nao-ler': '1' } } as RequestInit))
      .status;
    assert.equal(status, 413, 'a resposta da API ainda chega');
    responder = async () => new Response(null, { status: 204 });
    assert.equal((await fetch(`${base}/`)).status, 204, 'o servidor continua de pé');
  });
});

describe('corpoDe/1', () => {
  /** Emissor no lugar do IncomingMessage, para provocar cada evento na mão. */
  function fonteFalsa() {
    const ouvintes = new Map<string, ((...a: unknown[]) => void)[]>();
    const chamadas: string[] = [];
    const f = {
      on(evento: string, fn: (...a: unknown[]) => void) {
        ouvintes.set(evento, [...(ouvintes.get(evento) ?? []), fn]);
        return f;
      },
      removeAllListeners(evento: string) {
        ouvintes.delete(evento);
        return f;
      },
      pause: () => (chamadas.push('pause'), f),
      resume: () => (chamadas.push('resume'), f),
      emitir: (evento: string, ...a: unknown[]) => (ouvintes.get(evento) ?? []).forEach((fn) => fn(...a)),
      chamadas,
    };
    return f;
  }

  it('entrega os pedaços e termina no fim do pedido', async () => {
    const f = fonteFalsa();
    const corpo = corpoDe(f as never);
    f.emitir('data', Buffer.from('ab'));
    f.emitir('data', Buffer.from('cd'));
    f.emitir('end');
    assert.equal(await new Response(corpo).text(), 'abcd');
    assert.ok(f.chamadas.includes('pause'), 'pausa quando a fila enche');
  });

  it('erro do pedido vira erro do stream', async () => {
    const f = fonteFalsa();
    const corpo = corpoDe(f as never);
    f.emitir('error', new Error('abortado'));
    await assert.rejects(new Response(corpo).text(), /abortado/);
  });

  it('cancelar solta os ouvintes, descarta o resto e ignora erro tardio', async () => {
    const f = fonteFalsa();
    const corpo = corpoDe(f as never);
    await corpo.cancel();
    assert.equal(f.chamadas.at(-1), 'resume');
    f.emitir('data', Buffer.from('depois'));
    f.emitir('error', new Error('tardio'));
    assert.equal(ignorar(), undefined);
  });
});

describe('criarServidor/2 · com observador', () => {
  it('passa cada pedido por ele, só com o caminho, sem os parâmetros', async () => {
    const vistos: string[][] = [];
    const observado = criarServidor(async () => new Response(null, { status: 204 }), {
      acompanhar: (metodo, caminho, fazer) => (vistos.push([metodo, caminho]), fazer()),
    });
    await new Promise<void>((ok) => observado.listen(0, '127.0.0.1', ok));
    const a = observado.address();
    const r = await fetch(`http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}/admin/usuarios?busca=bia@example.com`);
    await new Promise<void>((ok) => observado.close(() => ok()));
    assert.equal(r.status, 204);
    assert.deepEqual(vistos, [['GET', '/admin/usuarios']]);
  });
});
