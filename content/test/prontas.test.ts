import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { filtrarProntas, regioesEmDestaque } from '../src/prontas.ts';
import type { Pose } from '../src/schema.ts';
import type { Regiao } from '../src/vocabulario.ts';

const pose = (nome: string, ...regiao: Regiao[]) => ({ nome, regiao }) as Pose;
const poses: Record<string, Pose> = {
  gato: pose('Gato', 'coluna'),
  arco: pose('Arco', 'coluna', 'quadril'),
  prancha: pose('Prancha', 'core'),
};
const poseDe = (s: string) => poses[s];
const itens = (...slugs: string[]) => slugs.map((p) => ({ pose: p }));
const lista = [
  { nome: 'Pausa na cadeira', descricao: 'Para o trabalho', autor: null, itens: itens('gato', 'arco') },
  { nome: 'Força', descricao: 'Abdômen firme', autor: 'João', itens: itens('prancha', 'sumida') },
];
const nomes = (texto: string, regiao: Regiao | null = null) => filtrarProntas(lista, { texto, regiao }, poseDe).map((s) => s.nome);

describe('regioesEmDestaque/2', () => {
  it('conta só a região de pelo menos um terço das posturas', () => {
    assert.deepEqual(regioesEmDestaque(itens('gato', 'arco', 'gato'), poseDe).sort(), ['coluna', 'quadril']);
    assert.deepEqual(regioesEmDestaque(itens('gato', 'arco', 'gato', 'gato'), poseDe), ['coluna']);
  });
  it('sem postura conhecida, nenhuma', () => assert.deepEqual(regioesEmDestaque(itens('sumida'), poseDe), []));
});

describe('filtrarProntas/3', () => {
  it('sem filtro, todas na mesma ordem', () => assert.deepEqual(nomes(''), ['Pausa na cadeira', 'Força']));
  it('acha por nome, descrição, autor e postura, sem acento', () => {
    assert.deepEqual(
      [nomes('CADEIRA'), nomes('abdomen'), nomes('joao'), nomes('arco'), nomes('maluvya')],
      [['Pausa na cadeira'], ['Força'], ['Força'], ['Pausa na cadeira'], ['Pausa na cadeira']],
    );
  });
  it('todas as palavras precisam bater', () => assert.deepEqual(nomes('cadeira joao'), []));
  it('filtra pela região em destaque', () => assert.deepEqual([nomes('', 'coluna'), nomes('cadeira', 'core')], [['Pausa na cadeira'], []]));
});
