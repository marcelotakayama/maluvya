import assert from 'node:assert/strict';
import { describe } from 'node:test';
import { criarRepoPerfisPublicos } from '../../../../src/adaptadores/saida/postgres/repo-perfis-publicos.ts';
import { itComBanco } from '../../../support/banco.ts';
import { criarUsuario } from '../../../support/fabrica.ts';

const DADOS = { nome: 'Paula', apresentacao: 'Dou aulas.', visivel: true };

describe('criarRepoPerfisPublicos/1', () => {
  itComBanco('cria, altera sem trocar o endereço, e os outros veem com o papel do momento', async (tx) => {
    const repo = criarRepoPerfisPublicos(tx);
    const ana = await criarUsuario(tx, { nome: 'Ana da conta' });
    assert.equal(await repo.meu(ana.id), null);
    const p = await repo.salvar(ana.id, DADOS);
    assert.deepEqual(p, { ...DADOS, id: p.id, oculto: false });
    assert.notEqual(p.id, ana.id);
    assert.equal((await repo.salvar(ana.id, { ...DADOS, nome: 'Paula B.' })).id, p.id);
    assert.equal((await repo.meu(ana.id))?.nome, 'Paula B.');
    await tx`update public.perfis set papel = 'professor' where id = ${ana.id}`;
    assert.deepEqual(await repo.ler(p.id), { id: p.id, nome: 'Paula B.', apresentacao: 'Dou aulas.', papel: 'professor', oculto: false });
  });
  itComBanco('quem não quer aparecer não aparece', async (tx) => {
    const repo = criarRepoPerfisPublicos(tx);
    const p = await repo.salvar((await criarUsuario(tx)).id, { ...DADOS, visivel: false });
    assert.equal(await repo.ler(p.id), null);
    assert.equal(await repo.ler(crypto.randomUUID()), null);
  });
  itComBanco('ocultado por um admin: salvar de novo não mostra', async (tx) => {
    const repo = criarRepoPerfisPublicos(tx);
    const ana = await criarUsuario(tx);
    const p = await repo.salvar(ana.id, DADOS);
    assert.equal(await repo.ocultar(p.id, true), true);
    assert.equal((await repo.salvar(ana.id, DADOS)).oculto, true);
    assert.equal((await repo.ler(p.id))?.oculto, true);
    await repo.ocultar(p.id, false);
    assert.equal((await repo.ler(p.id))?.oculto, false);
    assert.equal(await repo.ocultar(crypto.randomUUID(), true), false);
  });
});
