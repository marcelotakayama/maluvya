import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { filtroDoObjetivo, OBJETIVO_KEYS, objetivosEmOrdem, posturaDoDia, posturasDoObjetivo, prontasDoObjetivo } from '../src/inicio.ts';
import { Catalogo } from '../src/schema.ts';

const { poses } = Catalogo.parse(JSON.parse(readFileSync(new URL('../generated/poses.json', import.meta.url), 'utf8')));
const poseDe = (slug: string) => poses.find((p) => p.slug === slug);
const de = (n: number, filtro: (slug: string) => boolean) => poses.filter((p) => filtro(p.slug)).slice(0, n);
const pronta = (nome: string, slugs: string[], duracao: number | null = 30) => ({
  nome,
  itens: slugs.map((pose) => ({ pose, duracao })),
  descanso: null,
});

describe('objetivosEmOrdem/1', () => {
  it('sem respostas, a ordem padrão', () => assert.deepEqual(objetivosEmOrdem({}), OBJETIVO_KEYS));
  it('os escolhidos primeiro, depois o do lugar, sem repetir nem perder nenhum', () => {
    const r = objetivosEmOrdem({ objetivos: ['pernas', 'quadril'], lugar: 'trabalho' });
    assert.deepEqual(r.slice(0, 3), ['quadril', 'pernas', 'na-cadeira']);
    assert.equal(new Set(r).size, OBJETIVO_KEYS.length);
    assert.deepEqual(objetivosEmOrdem({ lugar: 'casa' }), OBJETIVO_KEYS);
  });
});

describe('posturasDoObjetivo/2', () => {
  it('todo objetivo tem pelo menos uma postura na biblioteca', () => {
    for (const o of OBJETIVO_KEYS) assert.ok(posturasDoObjetivo(poses, o).length > 0, o);
  });
  it('só as da região, do tipo ou da posição', () => {
    assert.ok(posturasDoObjetivo(poses, 'quadril').every((p) => p.regiao.includes('quadril')));
    assert.ok(posturasDoObjetivo(poses, 'na-cadeira').every((p) => p.posicao === 'na-cadeira'));
  });
  it('mexer no filtro devolvido não muda o próximo', () => {
    filtroDoObjetivo('quadril').regiao.push('coluna');
    assert.deepEqual(filtroDoObjetivo('quadril').regiao, ['quadril']);
  });
});

describe('prontasDoObjetivo/4', () => {
  const quadril = de(3, (s) => poseDe(s)!.regiao.includes('quadril')).map((p) => p.slug);
  const semQuadril = de(3, (s) => !poseDe(s)!.regiao.includes('quadril')).map((p) => p.slug);
  it('pela região em destaque', () => {
    const lista = [pronta('a', semQuadril), pronta('b', quadril)];
    assert.deepEqual(
      prontasDoObjetivo(lista, 'quadril', poseDe).map((s) => s.nome),
      ['b'],
    );
  });
  it('pela posição, quando é a de pelo menos metade das posturas; postura desconhecida não conta', () => {
    const cadeira = posturasDoObjetivo(poses, 'na-cadeira')[0]!.slug;
    const lista = [pronta('meio', [cadeira, 'gato']), pronta('pouco', [cadeira, 'gato', 'arco']), pronta('sumiu', ['nao-existe'])];
    assert.deepEqual(
      prontasDoObjetivo(lista, 'na-cadeira', poseDe).map((s) => s.nome),
      ['meio'],
    );
  });
  it('as que cabem no tempo vêm primeiro; as outras continuam na lista', () => {
    const lista = [pronta('livre', quadril, null), pronta('longa', quadril, 600), pronta('curta', quadril, 60)];
    assert.deepEqual(
      prontasDoObjetivo(lista, 'quadril', poseDe, 5).map((s) => s.nome),
      ['curta', 'livre', 'longa'],
    );
  });
});

describe('posturaDoDia/3', () => {
  it('a mesma o dia inteiro, outra no dia seguinte', () => {
    assert.equal(posturaDoDia(poses, '2026-12-25'), posturaDoDia(poses, '2026-12-25'));
    assert.notEqual(posturaDoDia(poses, '2026-12-25')?.slug, posturaDoDia(poses, '2026-12-26')?.slug);
  });
  it('entre as do que a pessoa procura', () => {
    for (let d = 10; d < 28; d++) assert.ok(posturaDoDia(poses, `2026-12-${d}`, ['quadril'])?.regiao.includes('quadril'));
  });
  it('sem nenhuma postura, nada', () => assert.equal(posturaDoDia([], '2026-12-25'), undefined));
});
