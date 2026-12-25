import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { executarPapel, USO } from '../../../../src/adaptadores/entrada/cli/papel.ts';
import { usuarioListado } from '../../../support/fabrica.ts';
import { depsPapeisFalsas } from '../../../support/fakes.ts';

describe('executarPapel/2', () => {
  it('promove pelo e-mail (normalizado) e conta o que mudou', async () => {
    const deps = depsPapeisFalsas({}, { porEmail: async (email) => usuarioListado({ email }) });
    assert.deepEqual(await executarPapel([' Bia@Example.com ', 'admin'], deps), {
      codigo: 0,
      mensagem: 'bia@example.com: aluno -> admin (sessões encerradas; a pessoa entra de novo)',
    });
    assert.deepEqual(deps.papeis.chamadas[0], ['porEmail', 'bia@example.com']);
  });

  it('avisa quando o papel já era esse', async () => {
    const deps = depsPapeisFalsas({}, { trocar: async () => 'professor' });
    assert.deepEqual(await executarPapel(['bia@example.com', 'professor'], deps), {
      codigo: 0,
      mensagem: 'bia@example.com já era professor',
    });
  });

  it('argumentos faltando ou sobrando mostram o uso', async () => {
    for (const args of [[], ['bia@example.com'], ['a@example.com', 'admin', 'x']]) {
      assert.deepEqual(await executarPapel(args, depsPapeisFalsas()), { codigo: 1, mensagem: USO });
    }
    assert.equal(USO, 'uso: npm run papel -- <email> <aluno|professor|admin>');
  });

  it('papel desconhecido', async () => {
    assert.deepEqual(await executarPapel(['bia@example.com', 'root'], depsPapeisFalsas()), {
      codigo: 1,
      mensagem: `papel desconhecido: root\n${USO}`,
    });
  });

  it('e-mail inválido não chega ao banco', async () => {
    const deps = depsPapeisFalsas();
    assert.deepEqual(await executarPapel(['bia', 'admin'], deps), { codigo: 1, mensagem: 'e-mail inválido: bia' });
    assert.deepEqual(deps.papeis.chamadas, []);
  });

  it('o único admin não é rebaixado', async () => {
    const deps = depsPapeisFalsas({}, { porEmail: async (email) => usuarioListado({ email }), trocar: async () => 'ultimo_admin' });
    assert.deepEqual(await executarPapel(['bia@example.com', 'aluno'], deps), {
      codigo: 1,
      mensagem: 'bia@example.com é o único admin: promova outra conta antes',
    });
  });

  it('e-mail sem conta', async () => {
    const deps = depsPapeisFalsas({}, { porEmail: async () => null });
    assert.deepEqual(await executarPapel(['x@example.com', 'admin'], deps), {
      codigo: 1,
      mensagem: 'nenhuma conta com o e-mail x@example.com',
    });
  });
});
