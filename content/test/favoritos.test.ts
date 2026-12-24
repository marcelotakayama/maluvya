import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ehFavorito, mudarFavoritos } from '../src/favoritos.ts';

const M = { posturas: ['gato', 'arco'], prontas: ['a'] };

describe('ehFavorito/3', () => {
  it('procura só na lista do tipo', () => {
    assert.equal(ehFavorito(M, 'postura', 'gato'), true);
    assert.equal(ehFavorito(M, 'pronta', 'gato'), false);
  });
});

describe('mudarFavoritos/2', () => {
  it('marca no topo da lista certa', () => {
    assert.deepEqual(mudarFavoritos(M, [{ tipo: 'postura', id: 'aguia', favorito: true }]), { ...M, posturas: ['aguia', 'gato', 'arco'] });
    assert.deepEqual(mudarFavoritos(M, [{ tipo: 'pronta', id: 'b', favorito: true }]), { ...M, prontas: ['b', 'a'] });
  });
  it('desmarca só o pedido', () => {
    assert.deepEqual(mudarFavoritos(M, [{ tipo: 'postura', id: 'gato', favorito: false }]), { ...M, posturas: ['arco'] });
  });
  it('repetir não duplica nem muda a ordem', () => {
    assert.equal(mudarFavoritos(M, [{ tipo: 'postura', id: 'arco', favorito: true }]), M);
    assert.equal(mudarFavoritos(M, [{ tipo: 'postura', id: 'aguia', favorito: false }]), M);
  });
  it('aplica em ordem: vale a última', () => {
    const vaiEVolta = [true, false].map((favorito) => ({ tipo: 'postura', id: 'aguia', favorito }) as const);
    assert.deepEqual(mudarFavoritos(M, vaiEVolta), M);
  });
});
