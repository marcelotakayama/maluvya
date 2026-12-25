import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { buscarPoses } from '../src/busca.ts';
import { filtrosVazios } from '../src/filtros.ts';
import {
  caminhoNoIdioma,
  ETIQUETA_DO_IDIOMA,
  IDIOMAS,
  idiomaDoCaminho,
  idiomaPreferido,
  NOME_DO_IDIOMA,
  poseNoIdioma,
  preencher,
  ROTULOS_TRADUZIDOS,
  semIdioma,
  trocaDeLado,
} from '../src/idiomas.ts';
import { resumoDoLembrete } from '../src/lembretes.ts';
import { resumoDaSequencia } from '../src/pratica.ts';
import type { Pose, TraducaoPose } from '../src/schema.ts';

const ler = (nome: string) => JSON.parse(readFileSync(new URL(`../generated/${nome}.json`, import.meta.url), 'utf8')) as unknown;
const { poses } = ler('poses') as { poses: Pose[] };
const traducoes = ler('traducoes') as Record<'en' | 'es', Record<string, TraducaoPose>>;
const emIngles = (s: string, v?: Record<string, unknown>) => preencher(ROTULOS_TRADUZIDOS[s]?.[0] ?? s, v);

describe('idiomaPreferido/1', () => {
  it('o primeiro da lista que o app tem, com ou sem região', () => {
    assert.equal(idiomaPreferido(['fr-FR', 'es-419', 'en-GB']), 'es');
    assert.equal(idiomaPreferido(['EN_us']), 'en');
  });
  it('nenhum conhecido: português', () => assert.equal(idiomaPreferido(['fr', null, undefined]), 'pt'));
  it('cada idioma tem nome e etiqueta', () => {
    for (const i of IDIOMAS) assert.ok(NOME_DO_IDIOMA[i] && ETIQUETA_DO_IDIOMA[i].startsWith(i));
  });
});

describe('idiomaDoCaminho/1, semIdioma/1 e caminhoNoIdioma/2', () => {
  it('lê o idioma só no começo e como pasta inteira', () => {
    assert.deepEqual(['/en', '/es/pose/gato', '/pose/en', '/entrar'].map(idiomaDoCaminho), ['en', 'es', null, null]);
  });
  it('tira o idioma', () => {
    assert.deepEqual(['/en', '/es/pose/gato', '/entrar'].map(semIdioma), ['/', '/pose/gato', '/entrar']);
  });
  it('troca o idioma sem empilhar', () => {
    assert.equal(caminhoNoIdioma('/es/posturas', 'en'), '/en/posturas');
    assert.equal(caminhoNoIdioma('/en/posturas', 'pt'), '/posturas');
  });
});

describe('preencher/2', () => {
  it('troca os campos, inclusive por zero, e deixa o que não veio', () => {
    assert.equal(preencher('{n} de {total}', { n: 0 }), '0 de {total}');
    assert.equal(preencher('{toString}'), '{toString}');
  });
});

describe('poseNoIdioma/2', () => {
  const pose = poses.find((p) => p.variacoes.length > 0 && trocaDeLado(p))!;
  const en = traducoes.en[pose.slug]!;
  it('troca os textos e mantém o que decide o comportamento', () => {
    const p = poseNoIdioma(pose, en);
    assert.equal(p.nome, en.nome);
    assert.deepEqual(p.passos, en.passos);
    assert.equal(trocaDeLado(p), true);
    assert.deepEqual([p.slug, p.musculos, p.imagem], [pose.slug, pose.musculos, pose.imagem]);
    assert.deepEqual(
      p.variacoes.map((v) => v.slug),
      pose.variacoes.map((v) => v.slug),
    );
    assert.ok(p.termosBusca.includes(pose.termosBusca) && p.termosBusca.includes(en.termosBusca));
  });
  it('sem tradução, ou com passos a mais ou a menos, fica em português', () => {
    assert.equal(poseNoIdioma(pose, undefined), pose);
    assert.equal(poseNoIdioma(pose, { ...en, passos: en.passos.slice(1) }), pose);
    assert.equal(poseNoIdioma(pose, { ...en, variacoes: [] }), pose);
  });
});

describe('conteúdo traduzido', () => {
  it('toda postura publicada tem tradução que bate com o original', () => {
    for (const i of ['en', 'es'] as const)
      for (const p of poses) assert.notEqual(poseNoIdioma(p, traducoes[i][p.slug]), p, `${i}: ${p.slug}`);
  });
  it('nenhuma tradução de postura que não está publicada', () => {
    const slugs = new Set(poses.map((p) => p.slug));
    for (const i of ['en', 'es'] as const)
      assert.deepEqual(
        Object.keys(traducoes[i]).filter((s) => !slugs.has(s)),
        [],
      );
  });
});

describe('textos com tradução', () => {
  it('resumo da sequência e do lembrete aceitam o tradutor', () => {
    assert.match(resumoDaSequencia([{ pose: 'gato', segundos: null }], 0, emIngles), /^1 pose\b/);
    assert.match(resumoDoLembrete([1, 2, 3, 4, 5, 6, 7], { hora: 7, minuto: 0 }, emIngles), /07:00$/);
    assert.doesNotMatch(resumoDoLembrete([1], { hora: 7, minuto: 0 }, emIngles), / às /);
  });
});

describe('buscarPoses/3 nos três idiomas', () => {
  const slugs = (texto: string) => buscarPoses(poses, filtrosVazios(), texto).resultados.map((p) => p.slug);
  it('a mesma busca em inglês e espanhol acha as mesmas posturas', () => {
    const pt = slugs('alongar quadril em pé');
    assert.ok(pt.length > 0 && pt.length < poses.length);
    assert.deepEqual(slugs('stretch hips standing'), pt);
    assert.deepEqual(slugs('estirar cadera de pie'), pt);
  });
  it('acha pelo nome traduzido, com o app naquele idioma', () => {
    const emEn = poses.map((p) => poseNoIdioma(p, traducoes.en[p.slug]));
    assert.ok(buscarPoses(emEn, filtrosVazios(), traducoes.en.gato!.nome).resultados.some((p) => p.slug === 'gato'));
  });
});
