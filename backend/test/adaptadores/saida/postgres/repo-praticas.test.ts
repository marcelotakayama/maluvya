import assert from 'node:assert/strict';
import { describe } from 'node:test';
import { criarRepoPerfis } from '../../../../src/adaptadores/saida/postgres/repo-perfis.ts';
import { criarRepoPraticas } from '../../../../src/adaptadores/saida/postgres/repo-praticas.ts';
import { itComBanco } from '../../../support/banco.ts';
import { criarUsuario, pratica } from '../../../support/fabrica.ts';

describe('criarRepoPraticas/1', () => {
  itComBanco('começa ligado e segue a preferência', async (tx) => {
    const repo = criarRepoPraticas(tx);
    const ana = await criarUsuario(tx);
    assert.equal(await repo.ligado(ana.id), true);
    for (const historico of [false, true]) {
      await criarRepoPerfis(tx).mudarPreferencias(ana.id, { historico });
      assert.equal(await repo.ligado(ana.id), historico);
    }
    assert.equal(await repo.ligado(crypto.randomUUID()), false);
  });
  itComBanco('guarda sem repetir; dias sem repetição e lista, do mais novo para o mais antigo', async (tx) => {
    const repo = criarRepoPraticas(tx);
    const ana = await criarUsuario(tx);
    const [a, b, c] = [pratica({ dia: '2026-12-01' }), pratica({ dia: '2026-12-03' }), pratica({ dia: '2026-12-03' })];
    for (const p of [a, b, b, c]) await repo.guardar(ana.id, p);
    assert.deepEqual(await repo.dias(ana.id), ['2026-12-03', '2026-12-01']);
    assert.equal(await repo.noDia(ana.id, '2026-12-03'), 2);
    assert.deepEqual((await repo.recentes(ana.id, 50)).at(-1), a);
    assert.equal((await repo.recentes(ana.id, 1)).length, 1);
  });
  itComBanco('excluir e limpar só mexem no próprio', async (tx) => {
    const repo = criarRepoPraticas(tx);
    const [ana, bia] = [await criarUsuario(tx), await criarUsuario(tx)];
    const [a, a2, b] = [pratica(), pratica(), pratica()];
    await repo.guardar(ana.id, a);
    await repo.guardar(ana.id, a2);
    await repo.guardar(bia.id, b);
    await repo.excluir(ana.id, a.id);
    await repo.excluir(ana.id, b.id);
    assert.deepEqual(await repo.recentes(ana.id, 50), [a2]);
    await repo.emFila(ana.id, (r) => r.limpar(ana.id));
    assert.deepEqual([await repo.dias(ana.id), await repo.recentes(bia.id, 50)], [[], [b]]);
  });
});
