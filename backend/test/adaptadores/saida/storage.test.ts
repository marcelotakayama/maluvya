import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarArmazem } from '../../../src/adaptadores/saida/storage.ts';
import { fetchFalso, respostaJson } from '../../support/fakes.ts';

const montar = (responder: Parameters<typeof fetchFalso>[0]) => {
  const f = fetchFalso(responder);
  return { f, a: criarArmazem({ url: 'http://interno', urlPublica: 'http://publico', chave: 'sb_secret_x', fetch: f }) };
};
const fora = () => Promise.reject(new Error('fora do ar'));

describe('linkDeEnvio/1', () => {
  it('assina com a chave secreta e devolve o endereço público', async () => {
    const { a, f } = montar(() => respostaJson(200, { url: '/object/upload/sign/anexos/c1?token=t' }));
    assert.equal(await a.linkDeEnvio('c1'), 'http://publico/storage/v1/object/upload/sign/anexos/c1?token=t');
    assert.equal(f.pedidos[0]?.url, 'http://interno/storage/v1/object/upload/sign/anexos/c1');
    assert.equal((f.pedidos[0]?.init.headers as Record<string, string>).apikey, 'sb_secret_x');
  });
  it('erro ou serviço fora: null', async () => {
    assert.equal(await montar(() => respostaJson(500, {})).a.linkDeEnvio('c1'), null);
    assert.equal(await montar(fora).a.linkDeEnvio('c1'), null);
  });
});

describe('conferir/2', () => {
  it('lê só o começo e o tamanho total', async () => {
    const { a, f } = montar(() => new Response(new Uint8Array([1, 2]), { status: 206, headers: { 'content-range': 'bytes 0-1/99' } }));
    assert.deepEqual(await a.conferir('c1', 2), { tamanho: 99, comeco: new Uint8Array([1, 2]) });
    assert.equal((f.pedidos[0]?.init.headers as Record<string, string>).Range, 'bytes=0-1');
  });
  it('arquivo que não chegou: null', async () => {
    assert.equal(await montar(() => respostaJson(400, {})).a.conferir('c1', 2), null);
    assert.equal(await montar(() => new Response(null, { status: 404 })).a.conferir('c1', 2), null);
  });
});

describe('links/1', () => {
  it('na ordem pedida, com null no que não existe', async () => {
    const { a } = montar(() =>
      respostaJson(200, [
        { path: 'b', signedURL: null },
        { path: 'a', signedURL: '/object/sign/anexos/a?token=t' },
      ]),
    );
    assert.deepEqual(await a.links(['a', 'b']), ['http://publico/storage/v1/object/sign/anexos/a?token=t', null]);
  });
  it('erro ou serviço fora: a conversa abre sem os links', async () => {
    assert.deepEqual(await montar(() => respostaJson(500, {})).a.links(['a']), [null]);
    assert.deepEqual(await montar(fora).a.links(['a']), [null]);
  });
});

describe('apagar/1', () => {
  it('diz se deu certo', async () => {
    const { a, f } = montar(() => respostaJson(200, []));
    assert.equal(await a.apagar(['a']), true);
    assert.deepEqual([f.pedidos[0]?.init.method, f.pedidos[0]?.init.body], ['DELETE', '{"prefixes":["a"]}']);
    assert.equal(await montar(() => respostaJson(500, {})).a.apagar(['a']), false);
  });
});
