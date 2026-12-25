import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lerJson, MAX_CORPO } from '../../../../src/adaptadores/entrada/http/corpo.ts';
import { falha, ok } from '../../../../src/dominio/compartilhado/resultado.ts';

const post = (corpo: BodyInit | null, cabecalhos: Record<string, string> = { 'Content-Type': 'application/json' }) =>
  new Request('http://x/', { method: 'POST', headers: cabecalhos, body: corpo, duplex: 'half' } as RequestInit);

/** Corpo em pedaços, sem Content-Length. */
const emPedacos = (pedacos: number, tamanho: number) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      for (let i = 0; i < pedacos; i++) c.enqueue(new TextEncoder().encode(' '.repeat(tamanho)));
      c.enqueue(new TextEncoder().encode('{"a":1}'));
      c.close();
    },
  });

describe('lerJson/2', () => {
  it('lê um JSON válido', async () => {
    assert.deepEqual(await lerJson(post('{"a":1}')), ok({ a: 1 }));
  });

  it('aceita charset no Content-Type', async () => {
    assert.deepEqual(await lerJson(post('[]', { 'Content-Type': 'application/json; charset=utf-8' })), ok([]));
  });

  it('recusa quem não manda application/json (força o preflight do CORS)', async () => {
    assert.deepEqual(await lerJson(post('{"a":1}', { 'Content-Type': 'text/plain' })), falha('invalido'));
    assert.deepEqual(await lerJson(post('{"a":1}', {})), falha('invalido'));
  });

  it('JSON quebrado é inválido', async () => {
    assert.deepEqual(await lerJson(post('{a:')), falha('invalido'));
  });

  it('sem corpo é inválido', async () => {
    assert.deepEqual(await lerJson(post(null)), falha('invalido'));
  });

  it('Content-Length acima do limite é recusado sem ler', async () => {
    const r = post('{}', { 'Content-Type': 'application/json', 'Content-Length': String(MAX_CORPO + 1) });
    assert.deepEqual(await lerJson(r), falha('grande'));
  });

  it('corpo em pedaços acima do limite é recusado no meio da leitura', async () => {
    assert.deepEqual(await lerJson(post(emPedacos(20, 1024))), falha('grande'));
  });

  it('corpo em pedaços dentro do limite é montado inteiro', async () => {
    assert.deepEqual(await lerJson(post(emPedacos(3, 10))), ok({ a: 1 }));
  });

  it('conexão que cai no meio do corpo é pedido inválido, e não erro do serviço', async () => {
    const cortado = new ReadableStream<Uint8Array>({
      pull(c) {
        c.error(new Error('aborted'));
      },
    });
    assert.deepEqual(await lerJson(post(cortado)), falha('invalido'));
  });

  it('o limite pode ser ajustado', async () => {
    assert.deepEqual(await lerJson(post('{"a":1}'), 3), falha('grande'));
  });
});
