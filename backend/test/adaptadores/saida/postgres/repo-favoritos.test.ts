import assert from 'node:assert/strict';
import { describe } from 'node:test';
import { criarRepoFavoritos } from '../../../../src/adaptadores/saida/postgres/repo-favoritos.ts';
import { criarRepoPublicacoes } from '../../../../src/adaptadores/saida/postgres/repo-publicacoes.ts';
import { itComBanco } from '../../../support/banco.ts';
import { criarUsuario, dadosPublicacao } from '../../../support/fabrica.ts';

const postura = (id: string) => ({ tipo: 'postura', id }) as const;
const pronta = (id: string) => ({ tipo: 'pronta', id }) as const;

describe('criarRepoFavoritos/1', () => {
  itComBanco('lista do mais novo para o mais antigo, sem repetir', async (tx) => {
    const repo = criarRepoFavoritos(tx);
    const ana = await criarUsuario(tx);
    const p = (await criarRepoPublicacoes(tx).enviar(dadosPublicacao(), { autorId: null, autorNome: null, porId: ana.id, noAr: true }))!;
    for (const alvo of [postura('gato'), pronta(p.id), postura('arco'), postura('gato'), pronta(p.id)]) await repo.marcar(ana.id, alvo);
    assert.deepEqual(await repo.listar(ana.id), { posturas: ['arco', 'gato'], prontas: [p.id] });
    assert.equal(await repo.quantos(ana.id), 3);
  });
  itComBanco('desmarca só o próprio, e só o alvo pedido', async (tx) => {
    const repo = criarRepoFavoritos(tx);
    const [ana, bia] = [await criarUsuario(tx), await criarUsuario(tx)];
    const p = (await criarRepoPublicacoes(tx).enviar(dadosPublicacao(), { autorId: null, autorNome: null, porId: ana.id, noAr: true }))!;
    for (const u of [ana, bia]) for (const alvo of [postura('gato'), pronta(p.id)]) await repo.marcar(u.id, alvo);
    await repo.desmarcar(ana.id, postura('gato'));
    assert.deepEqual(await repo.listar(ana.id), { posturas: [], prontas: [p.id] });
    await repo.desmarcar(ana.id, pronta(p.id));
    assert.deepEqual(await repo.listar(ana.id), { posturas: [], prontas: [] });
    assert.deepEqual(await repo.listar(bia.id), { posturas: ['gato'], prontas: [p.id] });
  });
  itComBanco('prontaNoAr: só a publicada; em análise e inexistente, não', async (tx) => {
    const repo = criarRepoFavoritos(tx);
    const ana = await criarUsuario(tx);
    const enviar = async (noAr: boolean) =>
      (await criarRepoPublicacoes(tx).enviar(dadosPublicacao(), { autorId: ana.id, autorNome: 'Ana', porId: ana.id, noAr }))!;
    assert.equal(await repo.prontaNoAr((await enviar(true)).id), true);
    assert.equal(await repo.prontaNoAr((await enviar(false)).id), false);
    assert.equal(await repo.prontaNoAr(crypto.randomUUID()), false);
  });
  itComBanco('emFila entrega o repositório da mesma transação', async (tx) => {
    const ana = await criarUsuario(tx);
    const n = await criarRepoFavoritos(tx).emFila(ana.id, async (repo) => {
      await repo.marcar(ana.id, postura('gato'));
      return repo.quantos(ana.id);
    });
    assert.equal(n, 1);
  });
});
