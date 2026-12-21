import assert from 'node:assert/strict';
import { describe } from 'node:test';
import { criarRepoPapeis } from '../../../../src/adaptadores/saida/postgres/repo-papeis.ts';
import { itComBanco } from '../../../support/banco.ts';
import { criarUsuario, emailNovo } from '../../../support/fabrica.ts';

const NINGUEM = '00000000-0000-4000-8000-00000000dead';

describe('criarRepoPapeis/1 · papelDe', () => {
  itComBanco('todo usuário novo é aluno', async (tx) => {
    const ana = await criarUsuario(tx);
    assert.equal(await criarRepoPapeis(tx).papelDe(ana.id), 'aluno');
  });
  itComBanco('quem não tem perfil fica sem papel', async (tx) => {
    assert.equal(await criarRepoPapeis(tx).papelDe(NINGUEM), null);
  });
});

describe('criarRepoPapeis/1 · trocar', () => {
  itComBanco('troca, devolve o anterior e registra quem trocou', async (tx) => {
    const repo = criarRepoPapeis(tx);
    const adm = await criarUsuario(tx);
    const bia = await criarUsuario(tx);
    assert.equal(await repo.trocar(adm.id, bia.id, 'professor'), 'aluno');
    assert.equal(await repo.papelDe(bia.id), 'professor');
    const [t] = await tx`select de::text, para::text, por from public.trocas_papel where usuario_id = ${bia.id}`;
    assert.deepEqual({ ...t }, { de: 'aluno', para: 'professor', por: adm.id });
  });
  itComBanco('o sistema troca sem autor', async (tx) => {
    const bia = await criarUsuario(tx);
    assert.equal(await criarRepoPapeis(tx).trocar(null, bia.id, 'admin'), 'aluno');
    const [t] = await tx`select por from public.trocas_papel where usuario_id = ${bia.id}`;
    assert.equal(t?.por, null);
  });
  itComBanco('usuário inexistente devolve null', async (tx) => {
    assert.equal(await criarRepoPapeis(tx).trocar(null, NINGUEM, 'admin'), null);
  });
});

describe('criarRepoPapeis/1 · listar e porEmail', () => {
  itComBanco('acha pelo trecho do e-mail, com nome, papel e data', async (tx) => {
    const email = emailNovo('busca-papel');
    const bia = await criarUsuario(tx, { nome: 'Bia', email });
    const lista = await criarRepoPapeis(tx).listar('BUSCA-PAPEL', 10, 0);
    assert.equal(lista.length, 1);
    assert.deepEqual({ ...lista[0], criadoEm: typeof lista[0]?.criadoEm }, { id: bia.id, email, nome: 'Bia', papel: 'aluno', criadoEm: 'string' });
  });
  itComBanco('respeita limite e deslocamento', async (tx) => {
    const repo = criarRepoPapeis(tx);
    for (let i = 0; i < 3; i++) await criarUsuario(tx, { email: emailNovo('pagina-papel') });
    assert.equal((await repo.listar('pagina-papel', 2, 0)).length, 2);
    assert.equal((await repo.listar('pagina-papel', 2, 2)).length, 1);
  });
  itComBanco('busca exata por e-mail', async (tx) => {
    const email = emailNovo('exato');
    const bia = await criarUsuario(tx, { email });
    const repo = criarRepoPapeis(tx);
    assert.equal((await repo.porEmail(email.toUpperCase()))?.id, bia.id);
    assert.equal(await repo.porEmail('ninguem-aqui@example.com'), null);
  });
});
