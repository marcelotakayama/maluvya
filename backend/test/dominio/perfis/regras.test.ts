import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validar } from '../../../src/dominio/contas/regras.ts';
import { esquemasPerfis, temContato } from '../../../src/dominio/perfis/regras.ts';

const BOM = { nome: ' Paula ', apresentacao: ' Dou aulas de yoga desde 2015. ', visivel: true };
const campos = (attrs: Record<string, unknown>) => {
  const r = validar(esquemasPerfis.salvar, { ...BOM, ...attrs });
  return r.ok ? null : r.erro.campos;
};

describe('temContato/1', () => {
  it('acha link, e-mail, rede social e telefone', () => {
    for (const t of ['https://x.y', 'www.loja', 'eu@example.com', '@paula', 'paula-yoga.com.br', '(11) 91234-5678', '11912345678'])
      assert.equal(temContato(t), true, t);
  });
  it('texto comum passa, com número e ponto', () => {
    for (const t of ['Aulas desde 2015. Adoro.', 'Pratico há 10 anos, 3 vezes por semana.', '']) assert.equal(temContato(t), false, t);
  });
});

describe('esquemasPerfis', () => {
  it('apara o nome e a apresentação', () => {
    const r = validar(esquemasPerfis.salvar, BOM);
    assert.deepEqual(r.ok && r.valor, { nome: 'Paula', apresentacao: 'Dou aulas de yoga desde 2015.', visivel: true });
  });
  it('o nome é obrigatório, não passa por oficial e não leva contato', () => {
    assert.deepEqual(campos({ nome: ' ' }), { nome: 'Escreva o nome que vai aparecer.' });
    assert.deepEqual(campos({ nome: 'x'.repeat(81) }), { nome: 'Use até 80 caracteres.' });
    assert.deepEqual(campos({ nome: 'Equipe Malu vya' }), { nome: 'Este nome parece o do Maluvya. Escolha outro.' });
    assert.deepEqual(campos({ nome: 'paula.com' }), { nome: 'Use só o nome, sem links nem contatos.' });
  });
  it('a apresentação pode ficar vazia, vai até 300 caracteres e não leva contato', () => {
    assert.equal(campos({ apresentacao: '' }), null);
    assert.deepEqual(campos({ apresentacao: 'x'.repeat(301) }), { apresentacao: 'Use até 300 caracteres.' });
    assert.deepEqual(campos({ apresentacao: 'Me chame no 11 91234-5678' }), { apresentacao: 'Tire links, e-mails e telefones.' });
  });
  it('ler e ocultar pedem um id de verdade', () => {
    assert.equal(validar(esquemasPerfis.ler, { id: 'x' }).ok, false);
    assert.equal(validar(esquemasPerfis.ocultar, { id: crypto.randomUUID() }).ok, false);
    assert.equal(validar(esquemasPerfis.ocultar, { id: crypto.randomUUID(), oculto: true }).ok, true);
  });
});
