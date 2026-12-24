import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validar } from '../../../src/dominio/contas/regras.ts';
import { esquemasPublicacoes as e } from '../../../src/dominio/publicacoes/regras.ts';
import { dadosPublicacao } from '../../support/fabrica.ts';

const id = crypto.randomUUID();
const campos = (r: { ok: boolean; erro?: { campos?: Record<string, string> } }) => (r.ok ? null : r.erro?.campos);

describe('esquemasPublicacoes.enviar', () => {
  it('aceita uma sequência com descrição', () => assert.equal(validar(e.enviar, dadosPublicacao()).ok, true));
  it('pede a descrição', () => {
    const texto = 'Conte em uma ou duas frases para que serve a sequência.';
    assert.deepEqual(campos(validar(e.enviar, dadosPublicacao({ descricao: ' curta ' }))), { descricao: texto });
    assert.deepEqual(campos(validar(e.enviar, { ...dadosPublicacao(), descricao: undefined })), { descricao: texto });
  });
  it('mantém as regras da sequência', () =>
    assert.deepEqual(campos(validar(e.enviar, dadosPublicacao({ itens: [] }))), { itens: 'Adicione pelo menos uma postura.' }));
});

describe('esquemasPublicacoes.decidir', () => {
  it('aprovar não pede mensagem', () =>
    assert.deepEqual(validar(e.decidir, { id, versao: 1, aprovar: true }), {
      ok: true,
      valor: { id, versao: 1, aprovar: true, mensagem: '' },
    }));
  it('rejeitar exige o motivo', () => {
    assert.deepEqual(campos(validar(e.decidir, { id, versao: 1, aprovar: false, mensagem: ' x ' })), {
      mensagem: 'Explique o motivo, para o professor saber o que ajustar.',
    });
    assert.equal(validar(e.decidir, { id, versao: 1, aprovar: false, mensagem: 'Falta o descanso' }).ok, true);
  });
});

describe('esquemasPublicacoes.retirar e revisao', () => {
  it('retirar exige o motivo', () => assert.equal(validar(e.retirar, { id, mensagem: '' }).ok, false));
  it('revisao aceita sem status e recusa um que não existe', () => {
    assert.equal(validar(e.revisao, {}).ok, true);
    assert.equal(validar(e.revisao, { status: 'x' }).ok, false);
  });
});
