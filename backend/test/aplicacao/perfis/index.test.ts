import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lerPerfil, meuPerfil, ocultarPerfil, salvarPerfil } from '../../../src/aplicacao/perfis/index.ts';
import type { PerfilPublico } from '../../../src/aplicacao/perfis/index.ts';
import { meuPerfil as umPerfil } from '../../support/fabrica.ts';
import { auditoriaFalsa, depsPapeisFalsas, perfisPublicosFalsos } from '../../support/fakes.ts';

const EU = 'usuario-1';
const id = '00000000-0000-4000-8000-0000000000c1';
const deps = (papel: 'aluno' | 'admin' = 'aluno', perfisPublicos = perfisPublicosFalsos()) => ({
  ...depsPapeisFalsas({ [EU]: papel }),
  perfisPublicos,
  auditoria: auditoriaFalsa(),
});
const oculto: PerfilPublico = { id, nome: 'Paula', apresentacao: '', papel: 'aluno', oculto: true };

describe('meuPerfil/2 e salvarPerfil/3', () => {
  it('devolve o da pessoa, ou null', async () => {
    assert.deepEqual(await meuPerfil(deps(), EU), { ok: true, valor: umPerfil() });
    assert.deepEqual(await meuPerfil({ perfisPublicos: perfisPublicosFalsos({ meu: async () => null }) }, EU), { ok: true, valor: null });
  });
  it('salva os dados limpos; inválidos não chegam ao banco', async () => {
    const d = deps();
    assert.equal((await salvarPerfil(d, EU, { nome: ' Bia ', apresentacao: '', visivel: false })).ok, true);
    assert.deepEqual(d.perfisPublicos.chamadas, [['salvar', EU, { nome: 'Bia', apresentacao: '', visivel: false }]]);
    assert.equal((await salvarPerfil(d, EU, {})).ok, false);
    assert.equal(d.perfisPublicos.chamadas.length, 1);
  });
});

describe('lerPerfil/3', () => {
  it('mostra o perfil de outra pessoa', async () => {
    const r = await lerPerfil(deps(), EU, { id });
    assert.equal(r.ok && r.valor.nome, 'Paula');
  });
  it('inexistente ou id inválido: recusa', async () => {
    const nenhum = deps('aluno', perfisPublicosFalsos({ ler: async () => null }));
    assert.deepEqual(await lerPerfil(nenhum, EU, { id }), { ok: false, erro: { codigo: 'inexistente' } });
    assert.equal((await lerPerfil(deps(), EU, { id: 'x' })).ok, false);
  });
  it('o que um admin ocultou só outro admin vê', async () => {
    const com = perfisPublicosFalsos({ ler: async () => oculto });
    assert.deepEqual(await lerPerfil(deps('aluno', com), EU, { id }), { ok: false, erro: { codigo: 'inexistente' } });
    assert.deepEqual(await lerPerfil(deps('admin', com), EU, { id }), { ok: true, valor: oculto });
  });
});

describe('ocultarPerfil/3', () => {
  it('só admin; fica registrado quem ocultou e quem mostrou', async () => {
    assert.deepEqual(await ocultarPerfil(deps(), EU, { id, oculto: true }), { ok: false, erro: { codigo: 'sem_permissao' } });
    const d = deps('admin');
    assert.equal((await ocultarPerfil(d, EU, { id, oculto: true })).ok, true);
    assert.equal((await ocultarPerfil(d, EU, { id, oculto: false })).ok, true);
    assert.deepEqual(d.auditoria.chamadas, [
      ['registrar', EU, 'perfil_ocultado', id],
      ['registrar', EU, 'perfil_mostrado', id],
    ]);
  });
  it('perfil que não existe ou pedido inválido: nada é registrado', async () => {
    const d = deps('admin', perfisPublicosFalsos({ ocultar: async () => false }));
    assert.deepEqual(await ocultarPerfil(d, EU, { id, oculto: true }), { ok: false, erro: { codigo: 'inexistente' } });
    assert.equal((await ocultarPerfil(d, EU, {})).ok, false);
    assert.deepEqual(d.auditoria.chamadas, []);
  });
});
