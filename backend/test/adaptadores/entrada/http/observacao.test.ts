import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CABECALHO_PEDIDO, criarObservador } from '../../../../src/adaptadores/entrada/http/observacao.ts';

function montar() {
  const linhas: Record<string, unknown>[] = [];
  const falhas: string[][] = [];
  const o = criarObservador({
    escrever: (l) => linhas.push(JSON.parse(l) as Record<string, unknown>),
    rotas: new Set(['/saude', '/admin/usuarios']),
    aoFalhar: (rota, pedido) => falhas.push([rota, pedido]),
    agora: () => 0,
  });
  return { o, linhas, falhas };
}
const responde = (status: number) => async () => new Response(null, { status });

describe('criarObservador/1 · acompanhar', () => {
  it('registra rota, status e tempo, e devolve o número do pedido no cabeçalho', async () => {
    const { o, linhas } = montar();
    const r = await o.acompanhar('GET', '/admin/usuarios', responde(200));
    assert.deepEqual(linhas, [
      {
        em: '1970-01-01T00:00:00.000Z',
        nivel: 'info',
        pedido: r.headers.get(CABECALHO_PEDIDO),
        rota: '/admin/usuarios',
        metodo: 'GET',
        status: 200,
        ms: 0,
      },
    ]);
  });
  it('caminho que não existe não vai para o log: pode ter dado pessoal', async () => {
    const { o, linhas } = montar();
    await o.acompanhar('GET', '/bia@example.com', responde(404));
    assert.equal(linhas[0]?.rota, 'desconhecida');
  });
  it('/saude só aparece quando falha, e 5xx avisa', async () => {
    const { o, linhas, falhas } = montar();
    await o.acompanhar('GET', '/saude', responde(200));
    assert.equal(linhas.length, 0);
    const r = await o.acompanhar('GET', '/saude', responde(503));
    assert.equal(linhas.at(-1)?.nivel, 'erro');
    assert.deepEqual(falhas, [['/saude', r.headers.get(CABECALHO_PEDIDO)]]);
  });
  it('sem quem avisar, segue; e o relógio padrão é o do sistema', async () => {
    const linhas: string[] = [];
    await criarObservador({ escrever: (l) => linhas.push(l), rotas: new Set() }).acompanhar('GET', '/x', responde(500));
    assert.equal(linhas.length, 1);
  });
});

describe('criarObservador/1 · assumirConsole', () => {
  it('cada linha escrita durante o pedido leva o número dele, mesmo com dois ao mesmo tempo', async () => {
    const { o, linhas } = montar();
    const alvo = { error: () => {}, warn: () => {} } as Pick<Console, 'error' | 'warn'>;
    o.assumirConsole(alvo);
    const falar = (texto: string, espera: number) => async () => {
      await new Promise((ok) => setTimeout(ok, espera));
      alvo.error(texto, new TypeError('com e-mail bia@example.com'));
      return new Response();
    };
    const [a, b] = await Promise.all([o.acompanhar('GET', '/a', falar('a', 5)), o.acompanhar('GET', '/b', falar('b', 1))]);
    const de = (m: string) => linhas.find((l) => l.mensagem === m);
    assert.equal(de('a')?.pedido, a.headers.get(CABECALHO_PEDIDO));
    assert.equal(de('b')?.pedido, b.headers.get(CABECALHO_PEDIDO));
    assert.doesNotMatch(JSON.stringify(linhas), /bia@example/, 'a mensagem do erro não vai para o log');
  });
  it('fora de um pedido, sem número; desfazer devolve o console', () => {
    const { o, linhas } = montar();
    const original = () => {};
    const alvo = { error: original, warn: original } as Pick<Console, 'error' | 'warn'>;
    const desfazer = o.assumirConsole(alvo);
    alvo.warn('limpeza', 3);
    assert.deepEqual(linhas, [{ em: '1970-01-01T00:00:00.000Z', nivel: 'aviso', mensagem: 'limpeza', detalhe: [3] }]);
    alvo.warn('só texto');
    assert.equal('detalhe' in linhas[1]!, false);
    desfazer();
    assert.equal(alvo.warn, original);
  });
});
