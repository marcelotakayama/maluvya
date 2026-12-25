import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as p from '../../../src/aplicacao/publicacoes/index.ts';
import { MAX_PUBLICACOES } from '../../../src/dominio/publicacoes/regras.ts';
import { dadosPublicacao } from '../../support/fabrica.ts';
import { auditoriaFalsa, papeisFalsos, publicacoesFalsas } from '../../support/fakes.ts';

const deps = (sobre: Parameters<typeof publicacoesFalsas>[0] = {}) => ({
  papeis: papeisFalsos({ prof: 'professor', adm: 'admin' }),
  segundoFator: true,
  auditoria: auditoriaFalsa(),
  publicacoes: publicacoesFalsas(sobre),
});
const id = crypto.randomUUID();
const codigo = (r: { ok: boolean; erro?: { codigo: string } }) => (r.ok ? 'ok' : r.erro?.codigo);
const quem = (d: ReturnType<typeof deps>) => d.publicacoes.chamadas.find(([m]) => m === 'enviar')?.[2];

describe('listarProntas/1 e pendentes/1', () => {
  it('devolvem o que o repositório tem', async () => {
    assert.deepEqual(await p.listarProntas(deps()), { ok: true, valor: [] });
    assert.equal(await p.pendentes(deps()), 2);
  });
});

describe('minhasPublicacoes/2', () => {
  it('professor vê as próprias; admin, também as oficiais; aluno, nada', async () => {
    const d = deps();
    assert.equal(codigo(await p.minhasPublicacoes(d, 'prof')), 'ok');
    assert.equal(codigo(await p.minhasPublicacoes(d, 'adm')), 'ok');
    assert.deepEqual(d.publicacoes.chamadas, [
      ['minhas', 'prof', false],
      ['minhas', 'adm', true],
    ]);
    assert.equal(codigo(await p.minhasPublicacoes(d, 'aluno')), 'sem_permissao');
  });
});

describe('enviarPublicacao/3', () => {
  it('aluno não envia', async () => assert.equal(codigo(await p.enviarPublicacao(deps(), 'aluno', dadosPublicacao())), 'sem_permissao'));
  it('de professor, vai para análise no nome dele', async () => {
    const d = deps();
    const r = await p.enviarPublicacao(d, 'prof', dadosPublicacao());
    assert.equal(r.ok && r.valor.status, 'em_analise');
    assert.deepEqual(quem(d), { autorId: 'prof', autorNome: 'Paula Prof', porId: 'prof', noAr: false });
  });
  it('de admin, vai ao ar na hora, como oficial', async () => {
    const d = deps();
    const r = await p.enviarPublicacao(d, 'adm', dadosPublicacao());
    assert.equal(r.ok && r.valor.status, 'publicada');
    assert.deepEqual(quem(d), { autorId: null, autorNome: null, porId: 'adm', noAr: true });
  });
  it('versão nova da própria volta para análise, mesmo no limite', async () => {
    const d = deps({ donoDe: async () => 'prof', quantas: async () => MAX_PUBLICACOES });
    assert.equal(codigo(await p.enviarPublicacao(d, 'prof', dadosPublicacao())), 'ok');
  });
  it('qualquer admin edita uma oficial; professor, não', async () => {
    const d = deps({ donoDe: async () => null });
    assert.equal(codigo(await p.enviarPublicacao(d, 'adm', dadosPublicacao())), 'ok');
    assert.equal(codigo(await p.enviarPublicacao(d, 'prof', dadosPublicacao())), 'inexistente');
  });
  it('ninguém edita a de outro professor, nem o admin', async () => {
    const d = deps({ donoDe: async () => 'outro' });
    assert.equal(codigo(await p.enviarPublicacao(d, 'prof', dadosPublicacao())), 'inexistente');
    assert.equal(codigo(await p.enviarPublicacao(d, 'adm', dadosPublicacao())), 'inexistente');
  });
  it('nome que parece o do Maluvya não assina publicação', async () => {
    for (const nome of ['Maluvya', 'Equipe  MALÚVYA', 'Malu.vya oficial']) {
      const d = deps({ nomeDe: async () => nome });
      const r = await p.enviarPublicacao(d, 'prof', dadosPublicacao());
      assert.match((!r.ok && r.erro.campos?.nome) || '', /parece o do Maluvya/, nome);
      assert.equal(quem(d), undefined);
    }
  });
  it('id que outro autor usou no meio do caminho: recusa', async () => {
    assert.equal(codigo(await p.enviarPublicacao(deps({ enviar: async () => null }), 'prof', dadosPublicacao())), 'inexistente');
  });
  it('professor no limite não cria outra', async () => {
    assert.equal(
      codigo(await p.enviarPublicacao(deps({ quantas: async () => MAX_PUBLICACOES }), 'prof', dadosPublicacao())),
      'limite_sequencias',
    );
  });
  it('dados inválidos não chegam ao banco', async () => {
    const d = deps();
    assert.equal(codigo(await p.enviarPublicacao(d, 'prof', {})), 'dados_invalidos');
    assert.deepEqual(d.publicacoes.chamadas, []);
  });
});

describe('excluirPublicacao/3', () => {
  it('o autor exclui a própria, mesmo que não seja mais professor', async () => {
    const d = deps({ donoDe: async () => 'ex-prof' });
    assert.equal(codigo(await p.excluirPublicacao(d, 'ex-prof', { id })), 'ok');
    assert.deepEqual(d.publicacoes.chamadas.at(-1), ['excluir', id]);
  });
  it('admin exclui a oficial; os outros, não', async () => {
    const d = deps({ donoDe: async () => null });
    assert.equal(codigo(await p.excluirPublicacao(d, 'adm', { id })), 'ok');
    assert.equal(codigo(await p.excluirPublicacao(d, 'prof', { id })), 'inexistente');
  });
  it('já não existe: dá certo; id inválido: recusa', async () => {
    assert.equal(codigo(await p.excluirPublicacao(deps(), 'prof', { id })), 'ok');
    assert.equal(codigo(await p.excluirPublicacao(deps(), 'prof', { id: 'x' })), 'dados_invalidos');
  });
});

describe('listarParaRevisao/3', () => {
  it('só admin, com filtro opcional', async () => {
    const d = deps();
    assert.equal(codigo(await p.listarParaRevisao(d, 'adm', { status: 'em_analise' })), 'ok');
    assert.deepEqual(d.publicacoes.chamadas, [['paraRevisao', 'em_analise']]);
    assert.equal(codigo(await p.listarParaRevisao(d, 'adm', { status: 'x' })), 'dados_invalidos');
    assert.equal(codigo(await p.listarParaRevisao(d, 'prof', {})), 'sem_permissao');
  });
});

describe('decidirPublicacao/3', () => {
  it('aprova a versão lida', async () => {
    const d = deps();
    const r = await p.decidirPublicacao(d, 'adm', { id, versao: 2, aprovar: true });
    assert.equal(r.ok && r.valor.status, 'publicada');
    assert.deepEqual(d.publicacoes.chamadas, [['decidir', { id, versao: 2, aprovar: true, mensagem: null, porId: 'adm' }]]);
  });
  it('rejeita com a mensagem', async () => {
    const r = await p.decidirPublicacao(deps(), 'adm', { id, versao: 1, aprovar: false, mensagem: 'Faltou o descanso' });
    assert.deepEqual(r.ok && [r.valor.status, r.valor.mensagem], ['rejeitada', 'Faltou o descanso']);
  });
  it('versão que mudou: desatualizado', async () =>
    assert.equal(
      codigo(await p.decidirPublicacao(deps({ decidir: async () => null }), 'adm', { id, versao: 1, aprovar: true })),
      'desatualizado',
    ));
  it('professor não decide, nem sobre a própria; sem motivo, não rejeita', async () => {
    assert.equal(codigo(await p.decidirPublicacao(deps(), 'prof', { id, versao: 1, aprovar: true })), 'sem_permissao');
    assert.equal(codigo(await p.decidirPublicacao(deps(), 'adm', { id, versao: 1, aprovar: false })), 'dados_invalidos');
  });
});

describe('retirarPublicacao/3', () => {
  it('só admin, com motivo', async () => {
    assert.equal(codigo(await p.retirarPublicacao(deps(), 'adm', { id, mensagem: 'Postura com erro' })), 'ok');
    assert.equal(codigo(await p.retirarPublicacao(deps(), 'adm', { id, mensagem: '' })), 'dados_invalidos');
    assert.equal(codigo(await p.retirarPublicacao(deps(), 'prof', { id, mensagem: 'Postura com erro' })), 'sem_permissao');
    assert.equal(
      codigo(await p.retirarPublicacao(deps({ retirar: async () => null }), 'adm', { id, mensagem: 'Postura com erro' })),
      'desatualizado',
    );
  });
});

describe('segurança do admin', () => {
  it('decidir e retirar ficam registrados; decisão recusada, não', async () => {
    const d = deps();
    await p.decidirPublicacao(d, 'adm', { id, versao: 2, aprovar: true });
    await p.decidirPublicacao(d, 'adm', { id, versao: 2, aprovar: false, mensagem: 'Faltou o descanso.' });
    await p.retirarPublicacao(d, 'adm', { id, mensagem: 'Tem um erro na ordem.' });
    assert.deepEqual(
      d.auditoria.chamadas.map((c) => c.slice(1)),
      [
        ['adm', 'publicacao_aprovada', id, { versao: 2 }],
        ['adm', 'publicacao_rejeitada', id, { versao: 2 }],
        ['adm', 'publicacao_retirada', id],
      ],
    );
    const velha = deps({ decidir: async () => null });
    await p.decidirPublicacao(velha, 'adm', { id, versao: 1, aprovar: true });
    assert.deepEqual(velha.auditoria.chamadas, []);
  });
  it('sem as duas etapas, o admin não apaga as oficiais, mas apaga as próprias', async () => {
    const com = (dono: string | null) => ({ ...deps({ donoDe: async () => dono }), segundoFator: false });
    assert.equal(codigo(await p.excluirPublicacao(com(null), 'adm', { id })), 'segundo_fator');
    assert.equal(codigo(await p.excluirPublicacao(com('adm'), 'adm', { id })), 'ok');
    assert.equal(codigo(await p.enviarPublicacao(com(null), 'adm', dadosPublicacao())), 'segundo_fator');
  });
});
