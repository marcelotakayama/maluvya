import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { listarFavoritos, salvarFavorito } from '../../../src/aplicacao/favoritos/index.ts';
import { MAX_FAVORITOS } from '../../../src/dominio/favoritos/regras.ts';
import { favoritosFalsos } from '../../support/fakes.ts';

const EU = 'usuario-1';
const GATO = { tipo: 'postura', id: 'gato' };
const PRONTA = { tipo: 'pronta', id: '00000000-0000-4000-8000-00000000000a' };

describe('listarFavoritos/2', () => {
  it('devolve os do usuário', async () => {
    const favoritos = favoritosFalsos({ posturas: ['gato'] });
    assert.deepEqual(await listarFavoritos({ favoritos }, EU), { posturas: ['gato'], prontas: [] });
    assert.deepEqual(favoritos.chamadas, [['listar', EU]]);
  });
});

describe('salvarFavorito/3', () => {
  it('marca uma postura', async () => {
    const favoritos = favoritosFalsos();
    assert.deepEqual(await salvarFavorito({ favoritos }, EU, { ...GATO, favorito: true }), { ok: true, valor: null });
    assert.deepEqual(favoritos.chamadas.at(-1), ['marcar', EU, GATO]);
  });
  it('marca uma sequência pronta que está no ar', async () => {
    const favoritos = favoritosFalsos();
    assert.equal((await salvarFavorito({ favoritos }, EU, { ...PRONTA, favorito: true })).ok, true);
    assert.deepEqual(favoritos.chamadas.at(-1), ['marcar', EU, PRONTA]);
  });
  it('sequência que não está no ar: recusa', async () => {
    const favoritos = favoritosFalsos({}, { prontaNoAr: async () => false });
    const r = await salvarFavorito({ favoritos }, EU, { ...PRONTA, favorito: true });
    assert.deepEqual(r, { ok: false, erro: { codigo: 'inexistente' } });
  });
  it('desmarca, mesmo o que saiu do ar e com a conta no limite', async () => {
    const favoritos = favoritosFalsos({}, { prontaNoAr: async () => false, quantos: async () => MAX_FAVORITOS });
    assert.equal((await salvarFavorito({ favoritos }, EU, { ...PRONTA, favorito: false })).ok, true);
    assert.deepEqual(favoritos.chamadas, [['desmarcar', EU, PRONTA]]);
  });
  it('no limite, não marca', async () => {
    const favoritos = favoritosFalsos({}, { quantos: async () => MAX_FAVORITOS });
    const r = await salvarFavorito({ favoritos }, EU, { ...GATO, favorito: true });
    assert.deepEqual(r, { ok: false, erro: { codigo: 'limite_favoritos' } });
  });
  it('entrada inválida não chega ao banco', async () => {
    const favoritos = favoritosFalsos();
    const r = await salvarFavorito({ favoritos }, EU, { tipo: 'postura', id: 'X', favorito: true });
    assert.equal(!r.ok && r.erro.codigo, 'dados_invalidos');
    assert.deepEqual(favoritos.chamadas, []);
  });
});
