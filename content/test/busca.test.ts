import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buscarPoses } from '../src/busca.ts';
import { filtrosVazios } from '../src/filtros.ts';
import type { Pose } from '../src/schema.ts';

const pose = (attrs: Partial<Pose>): Pose =>
  ({
    slug: 'x',
    nome: 'X',
    musculos: ['gluteos'],
    regiao: ['quadril'],
    tipo: ['alongamento'],
    posicao: 'em-pe',
    beneficios: [],
    contraindicacoes: [],
    passos: [],
    variacoes: [],
    relacionadas: [],
    ...attrs,
  }) as unknown as Pose;
const poses = [
  pose({ slug: 'pombo', nome: 'Pombo' }),
  pose({ slug: 'torcao', nome: 'Torção deitado', regiao: ['coluna'], posicao: 'sentado' }),
];
const slugs = (q: string, f = filtrosVazios()) => buscarPoses(poses, f, q).resultados.map((p) => p.slug);

describe('buscarPoses/3', () => {
  it('sem texto nem filtro devolve tudo', () => assert.deepEqual(slugs(''), ['pombo', 'torcao']));
  it('entende termos do vocabulário e os sugere como filtro', () => {
    const r = buscarPoses(poses, filtrosVazios(), 'alongar quadril');
    assert.deepEqual(
      r.resultados.map((p) => p.slug),
      ['pombo'],
    );
    assert.deepEqual(
      r.sugestoes.map((s) => s.valor),
      ['alongamento', 'quadril'],
    );
  });
  it('termo que já é filtro não é sugerido de novo', () => {
    assert.deepEqual(buscarPoses(poses, { ...filtrosVazios(), regiao: ['quadril'] }, 'quadril').sugestoes, []);
  });
  it('se a leitura por termos zera, vale o nome da postura', () => assert.deepEqual(slugs('torção deitado'), ['torcao']));
  it('nada encontrado: lista vazia', () => assert.deepEqual(slugs('zzz'), []));
});
