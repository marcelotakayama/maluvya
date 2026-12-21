import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validar } from '../../../src/dominio/contas/regras.ts';
import { PAPEIS, PAPEL_PADRAO, ehPapel, esquemasPapeis, podeTrocar, temPapel } from '../../../src/dominio/papeis/regras.ts';

const UUID = '00000000-0000-4000-8000-000000000002';

describe('PAPEIS', () => {
  it('vai do menor para o maior, e o padrão é aluno', () => {
    assert.deepEqual(PAPEIS, ['aluno', 'professor', 'admin']);
    assert.equal(PAPEL_PADRAO, 'aluno');
  });
});

describe('ehPapel/1', () => {
  it('aceita só os três papéis', () => {
    for (const p of PAPEIS) assert.equal(ehPapel(p), true);
    for (const v of ['Admin', 'root', '', null, 1, undefined]) assert.equal(ehPapel(v), false);
  });
});

describe('temPapel/2', () => {
  it('o admin alcança todos os papéis', () => {
    for (const p of PAPEIS) assert.equal(temPapel('admin', p), true);
  });
  it('o professor alcança aluno e professor, não admin', () => {
    assert.equal(temPapel('professor', 'aluno'), true);
    assert.equal(temPapel('professor', 'professor'), true);
    assert.equal(temPapel('professor', 'admin'), false);
  });
  it('o aluno só alcança aluno', () => {
    assert.equal(temPapel('aluno', 'aluno'), true);
    assert.equal(temPapel('aluno', 'professor'), false);
  });
});

describe('podeTrocar/2', () => {
  it('o admin troca o papel de outra pessoa', () => {
    assert.deepEqual(podeTrocar({ id: 'a', papel: 'admin' }, 'b'), { ok: true, valor: null });
  });
  it('aluno e professor não trocam papéis', () => {
    for (const papel of ['aluno', 'professor'] as const) {
      assert.deepEqual(podeTrocar({ id: 'a', papel }, 'b'), { ok: false, erro: { codigo: 'sem_permissao' } });
    }
  });
  it('nem o admin troca o próprio papel', () => {
    assert.deepEqual(podeTrocar({ id: 'a', papel: 'admin' }, 'a'), { ok: false, erro: { codigo: 'proprio_papel' } });
  });
  it('quem não é admin recebe sem_permissao mesmo mirando a si mesmo', () => {
    assert.deepEqual(podeTrocar({ id: 'a', papel: 'aluno' }, 'a'), { ok: false, erro: { codigo: 'sem_permissao' } });
  });
});

describe('esquemasPapeis.trocar', () => {
  it('aceita usuário e papel válidos', () => {
    assert.deepEqual(validar(esquemasPapeis.trocar, { usuarioId: UUID, papel: 'professor' }), {
      ok: true,
      valor: { usuarioId: UUID, papel: 'professor' },
    });
  });
  it('recusa id que não é uuid e papel desconhecido, com mensagem por campo', () => {
    assert.deepEqual(validar(esquemasPapeis.trocar, { usuarioId: 'x', papel: 'root' }), {
      ok: false,
      erro: { codigo: 'dados_invalidos', campos: { usuarioId: 'Usuário inválido.', papel: 'Escolha aluno, professor ou admin.' } },
    });
  });
});

describe('esquemasPapeis.listar', () => {
  it('sem nada, busca vazia na primeira página', () => {
    assert.deepEqual(validar(esquemasPapeis.listar, {}), { ok: true, valor: { busca: '', pagina: 1 } });
  });
  it('aceita a página como texto (vem da query string) e apara a busca', () => {
    assert.deepEqual(validar(esquemasPapeis.listar, { busca: ' ana ', pagina: '3' }), { ok: true, valor: { busca: 'ana', pagina: 3 } });
  });
  it('recusa página zero, fracionada ou absurda', () => {
    for (const pagina of ['0', '1.5', '99999', 'x']) {
      const r = validar(esquemasPapeis.listar, { pagina });
      assert.equal(r.ok, false, pagina);
      assert.equal(!r.ok && r.erro.campos?.pagina, 'Página inválida.');
    }
  });
  it('recusa busca longa demais', () => {
    const r = validar(esquemasPapeis.listar, { busca: 'a'.repeat(255) });
    assert.equal(!r.ok && r.erro.campos?.busca, 'Busca longa demais.');
  });
});
