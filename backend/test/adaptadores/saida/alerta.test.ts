import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarAlerta } from '../../../src/adaptadores/saida/alerta.ts';
import { fetchFalso } from '../../support/fakes.ts';

const texto = (init: RequestInit | undefined) => (JSON.parse(String(init?.body)) as { text: string }).text;

/** Troca console.warn durante `fn` e devolve o que foi escrito. */
async function avisos(fn: () => Promise<void>): Promise<unknown[][]> {
  const original = console.warn;
  const linhas: unknown[][] = [];
  console.warn = (...a: unknown[]) => linhas.push(a);
  try {
    await fn();
  } finally {
    console.warn = original;
  }
  return linhas;
}

describe('criarAlerta/1', () => {
  it('avisa uma vez por intervalo e conta os que calou', async () => {
    let agora = 0;
    const f = fetchFalso(() => new Response());
    const alertar = criarAlerta({ url: 'https://canal.example', fetch: f, intervaloMs: 100, agora: () => agora });
    await alertar('/sequencias', 'p1');
    await alertar('/sequencias', 'p2');
    await alertar('/contas/entrar', 'p3');
    assert.equal(f.pedidos.length, 1);
    assert.equal(texto(f.pedidos[0]?.init), 'Maluvya: erro na API em /sequencias. Pedido p1.');
    agora = 100;
    await alertar('/saude', 'p4');
    assert.match(texto(f.pedidos[1]?.init), /Pedido p4\. Outros 2 erros/);
  });
  it('canal fora do ar ou recusando não derruba nada', async () => {
    const fora = criarAlerta({ url: 'https://c.example', fetch: fetchFalso(() => Promise.reject(new Error('rede'))) });
    const recusa = criarAlerta({ url: 'https://c.example', fetch: fetchFalso(() => new Response(null, { status: 404 })) });
    assert.deepEqual(await avisos(async () => (await fora('/x', 'p'), recusa('/x', 'p'))), [
      ['alerta: o canal não respondeu'],
      ['alerta: o canal recusou o aviso', 404],
    ]);
  });
});
