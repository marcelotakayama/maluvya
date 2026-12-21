import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hashHex } from '../../../src/dominio/compartilhado/cripto.ts';
import { criarVerificadorHibp } from '../../../src/adaptadores/saida/hibp.ts';
import { capturarLog, fetchFalso } from '../../support/fakes.ts';

const SENHA = 'password123';

describe('criarVerificadorHibp/2 · vazada', () => {
  it('manda só os 5 primeiros caracteres do SHA-1, com enchimento', async () => {
    const hash = (await hashHex('SHA-1', SENHA)).toUpperCase();
    const f = fetchFalso(() => new Response(''));
    await criarVerificadorHibp(f).vazada(SENHA);
    assert.equal(f.pedidos[0]?.url, `https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`);
    assert.equal((f.pedidos[0]?.init.headers as Record<string, string>)['Add-Padding'], 'true');
    assert.ok(!f.pedidos[0]?.url.includes(hash.slice(5)));
  });

  it('senha na lista: vazada', async () => {
    const hash = (await hashHex('SHA-1', SENHA)).toUpperCase();
    const f = fetchFalso(() => new Response(`AAAAA:1\r\n${hash.slice(5)}:12\r\n`));
    assert.equal(await criarVerificadorHibp(f).vazada(SENHA), true);
  });

  it('senha fora da lista: não vazada', async () => {
    const f = fetchFalso(() => new Response('AAAAA:1'));
    assert.equal(await criarVerificadorHibp(f).vazada(SENHA), false);
  });

  it('serviço com erro HTTP: o cadastro segue', async () => {
    const f = fetchFalso(() => new Response('', { status: 503 }));
    assert.equal(await criarVerificadorHibp(f).vazada(SENHA), false);
  });

  it('serviço fora do ar: o cadastro segue, com aviso no log', async () => {
    const f = fetchFalso(() => Promise.reject(new TypeError('fetch failed')));
    let r: boolean | undefined;
    const log = await capturarLog(async () => (r = await criarVerificadorHibp(f).vazada(SENHA)));
    assert.equal(r, false);
    assert.deepEqual(log, [['cadastro: checagem de senha vazada indisponível']]);
  });
});
