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
  itComBanco('avaliar: só a própria, e a resposta pode mudar', async (tx) => {
    const repo = criarRepoPraticas(tx);
    const [ana, bia] = [await criarUsuario(tx), await criarUsuario(tx)];
    const p = pratica();
    await repo.guardar(ana.id, p);
    assert.equal(await repo.avaliar(bia.id, p.id, 'sim'), false);
    assert.equal(await repo.avaliar(ana.id, p.id, 'sim'), true);
    assert.equal(await repo.avaliar(ana.id, p.id, 'nao'), true);
    const [l] = await tx<{ ajudou: string }[]>`select ajudou from public.praticas where id = ${p.id}`;
    assert.equal(l?.ajudou, 'nao');
  });
  itComBanco('resumoAvaliacoes: soma tudo, e só detalha o que 3 pessoas responderam', async (tx) => {
    const repo = criarRepoPraticas(tx);
    const antes = await repo.resumoAvaliacoes();
    const respostas = ['sim', 'um_pouco', 'nao'] as const;
    for (const ajudou of respostas) {
      const { id } = await criarUsuario(tx);
      await repo.guardar(id, pratica({ alvo: 'postura-de-teste', ajudou }));
      if (ajudou !== 'nao') await repo.guardar(id, pratica({ alvo: 'pouca-gente', ajudou }));
    }
    const r = await repo.resumoAvaliacoes();
    assert.deepEqual(
      respostas.map((a) => r[a] - antes[a]),
      [2, 2, 1],
    );
    assert.deepEqual(
      r.itens.find((i) => i.alvo === 'postura-de-teste'),
      { tipo: 'postura', alvo: 'postura-de-teste', nome: null, sim: 1, um_pouco: 1, nao: 1 },
    );
    assert.ok(!r.itens.some((i) => i.alvo === 'pouca-gente'));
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
