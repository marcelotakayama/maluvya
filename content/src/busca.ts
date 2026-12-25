import { emTodos, filtrar, filtrosVazios, FACETAS, juntar, ROTULOS, type Faceta, type Filtros } from './filtros.ts';
import { normalizar } from './normalizar.ts';
import type { Pose } from './schema.ts';

/**
 * Busca em linguagem natural: "alongar quadril de pé" vira
 * { tipo: [alongamento], regiao: [quadril], posicao: [em-pe] } sem texto livre sobrando.
 * O que não for reconhecido continua como texto livre (nome, sânscrito, apelidos).
 *
 * O dicionário nasce dos rótulos do vocabulário (todo termo novo já é
 * pesquisável), nos três idiomas, e ganha sinônimos do jeito que aluno escreve. É um só para todos
 * os idiomas: quem usa o app em inglês também acha digitando em português.
 */

type Termo = { faceta: Faceta; valor: string };

const SINONIMOS: Record<string, Termo[]> = {};
const sin = (faceta: Faceta, valor: string, ...frases: string[]) => {
  for (const f of frases) (SINONIMOS[f] ??= []).push({ faceta, valor });
};

sin('tipo', 'alongamento', 'alongar', 'alongue', 'esticar', 'flexibilidade');
sin('tipo', 'forca', 'fortalecer', 'fortalecimento', 'firmar');
sin('tipo', 'mobilidade', 'soltar', 'destravar', 'mobilizar');
sin('tipo', 'equilibrio', 'equilibrar');

sin('posicao', 'em-pe', 'de pe');
sin('posicao', 'sentado', 'sentada', 'sentar');
sin('posicao', 'ajoelhado', 'ajoelhada', 'de joelhos');
sin('posicao', 'deitado', 'deitada', 'deitar');
sin('posicao', 'apoio-nas-maos', 'quatro apoios', 'de quatro');
sin('posicao', 'na-cadeira', 'cadeira', 'escritorio');

sin('regiao', 'coluna', 'costas');
sin('regiao', 'lombar', 'costas', 'lombar baixa');
sin('regiao', 'abdomen', 'barriga', 'core');
sin('regiao', 'posterior-de-coxa', 'posterior', 'posterior da coxa', 'atras da coxa');
sin('regiao', 'parte-interna-da-coxa', 'virilha', 'coxa interna', 'interna da coxa');
sin('regiao', 'frente-da-coxa', 'frente da coxa');
sin('regiao', 'pernas-e-tornozelos', 'perna', 'pernas', 'tornozelo', 'tornozelos');
sin('regiao', 'bracos-e-punhos', 'braco', 'bracos', 'punho', 'punhos');
sin('regiao', 'ombros', 'ombro');

sin('musculo', 'isquiotibiais', 'isquios');
sin('musculo', 'gluteos', 'bumbum');

// Inglês
sin('tipo', 'alongamento', 'stretch', 'stretches', 'flexibility');
sin('tipo', 'forca', 'strong', 'strengthen', 'strengthening');
sin('tipo', 'mobilidade', 'loosen', 'loosen up', 'mobilize');
sin('tipo', 'equilibrio', 'balancing');
sin('posicao', 'em-pe', 'stand', 'standing up');
sin('posicao', 'sentado', 'sitting', 'sit');
sin('posicao', 'ajoelhado', 'kneel', 'on my knees');
sin('posicao', 'deitado', 'lying', 'lie down', 'on the floor');
sin('posicao', 'apoio-nas-maos', 'all fours', 'on all fours', 'hands and knees');
sin('posicao', 'na-cadeira', 'chair', 'desk', 'office');
sin('regiao', 'coluna', 'back');
sin('regiao', 'lombar', 'back', 'low back', 'lumbar');
sin('regiao', 'abdomen', 'belly', 'stomach');
sin('regiao', 'quadril', 'hip');
sin('regiao', 'posterior-de-coxa', 'back of thigh');
sin('regiao', 'parte-interna-da-coxa', 'groin', 'inner thighs');
sin('regiao', 'frente-da-coxa', 'front of thigh');
sin('regiao', 'pernas-e-tornozelos', 'leg', 'legs', 'ankle', 'ankles');
sin('regiao', 'bracos-e-punhos', 'arm', 'arms', 'wrist', 'wrists');
sin('musculo', 'isquiotibiais', 'hamstring');
sin('musculo', 'quadriceps', 'quads');
sin('musculo', 'panturrilha', 'calf');

// Espanhol
sin('tipo', 'alongamento', 'estirar', 'flexibilidad');
sin('tipo', 'forca', 'fortalecimiento');
sin('tipo', 'mobilidade', 'movilizar');
sin('posicao', 'sentado', 'sentarse');
sin('posicao', 'ajoelhado', 'arrodillado', 'arrodillada');
sin('posicao', 'deitado', 'acostada', 'tumbado', 'tumbada');
sin('posicao', 'apoio-nas-maos', 'cuatro apoyos', 'a cuatro patas');
sin('posicao', 'na-cadeira', 'silla', 'oficina');
sin('regiao', 'coluna', 'espalda');
sin('regiao', 'lombar', 'espalda', 'espalda baja', 'lumbar');
sin('regiao', 'abdomen', 'vientre');
sin('regiao', 'posterior-de-coxa', 'posterior del muslo');
sin('regiao', 'parte-interna-da-coxa', 'ingle', 'interior del muslo');
sin('regiao', 'pernas-e-tornozelos', 'pierna', 'piernas', 'tobillo', 'tobillos');
sin('regiao', 'bracos-e-punhos', 'brazo', 'brazos', 'muneca', 'munecas');

/** Palavras que só ligam a frase. Saem do texto livre para não exigir match. */
const PALAVRAS_VAZIAS = new Set(
  (
    'a o as os e de da do das dos em no na nos nas para pra pro com um uma que me meu minha ' +
    'pose poses postura posturas exercicio exercicios yoga quero algo alguma algum trabalhar trabalha ' +
    'trabalham trabalhe so ' +
    // As posturas não têm nível (decisoes.md, 2026-12-20): palavras de dificuldade são
    // ignoradas, então "fáceis para quadril" mostra todas as de quadril, em vez de nada.
    'facil faceis leve leves simples basica basicas basico basicos iniciante iniciantes comecar comecando ' +
    'intermediario intermediaria medio media moderada moderado avancado avancada avancados avancadas ' +
    'dificil dificeis intensa intenso desafiadora desafiador ' +
    // Inglês e espanhol: as mesmas ideias.
    'the an of for my and with to in on at i want need some something work works working exercise exercises poses ' +
    'easy simple light gentle basic beginner beginners medium intermediate advanced hard difficult intense challenging ' +
    'el la los las del al y con para por mi mis un una quiero algo trabajar trabaja ejercicio ejercicios ' +
    'ligero ligera suave principiante principiantes intermedio intermedia avanzado avanzada dificiles'
  ).split(' '),
);

const semPlural = (w: string) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
const chave = (frase: string) => normalizar(frase).split(' ').map(semPlural).join(' ');

function montarDicionario(): Map<string, Termo[]> {
  const dic = new Map<string, Termo[]>();
  const add = (frase: string, termo: Termo) => {
    const k = chave(frase);
    if (!k) return;
    const lista = dic.get(k) ?? [];
    if (!lista.some((t) => t.faceta === termo.faceta && t.valor === termo.valor)) lista.push(termo);
    dic.set(k, lista);
  };
  for (const faceta of FACETAS) {
    for (const [valor, rotulo] of Object.entries(ROTULOS[faceta] as Record<string, string>)) {
      for (const r of emTodos(rotulo)) add(r, { faceta, valor });
      add(valor.replace(/-/g, ' '), { faceta, valor });
    }
  }
  for (const [frase, termos] of Object.entries(SINONIMOS)) for (const t of termos) add(frase, t);
  return dic;
}

const DICIONARIO = montarDicionario();
const MAIOR_FRASE = Math.max(...[...DICIONARIO.keys()].map((k) => k.split(' ').length));

export interface Reconhecido extends Termo {
  /** Trecho do texto original (normalizado) que gerou o termo. */
  trecho: string;
}

export interface BuscaInterpretada {
  filtros: Filtros;
  /** Texto livre que sobrou, sem as palavras de ligação. */
  resto: string;
  reconhecidos: Reconhecido[];
}

export function interpretarBusca(texto: string): BuscaInterpretada {
  const palavras = normalizar(texto).split(' ').filter(Boolean);
  const filtros = filtrosVazios();
  const reconhecidos: Reconhecido[] = [];
  const sobra: string[] = [];

  let i = 0;
  while (i < palavras.length) {
    let casou = false;
    // Frase mais longa primeiro: "flexores do quadril" ganha de "quadril".
    for (let n = Math.min(MAIOR_FRASE, palavras.length - i); n >= 1; n--) {
      const trecho = palavras.slice(i, i + n);
      const termos = DICIONARIO.get(trecho.map(semPlural).join(' '));
      if (!termos) continue;
      for (const t of termos) {
        const atual = filtros[t.faceta] as string[];
        if (!atual.includes(t.valor)) atual.push(t.valor);
        reconhecidos.push({ ...t, trecho: trecho.join(' ') });
      }
      i += n;
      casou = true;
      break;
    }
    if (!casou) {
      const w = palavras[i] as string;
      if (!PALAVRAS_VAZIAS.has(w)) sobra.push(w);
      i += 1;
    }
  }

  return { filtros, resto: sobra.join(' '), reconhecidos };
}

/** Resultado da busca com filtros: o que a lista mostra e o que o texto quis dizer. */
export interface ResultadoBusca {
  interpretada: BuscaInterpretada;
  /** Filtros que valeram: os fixados mais os entendidos no texto. */
  efetivos: Filtros;
  /** Texto que sobrou para procurar nos nomes. */
  resto: string;
  resultados: Pose[];
  /** Termos entendidos que ainda não são filtro. */
  sugestoes: Reconhecido[];
}

export function buscarPoses(poses: readonly Pose[], filtros: Filtros, q: string): ResultadoBusca {
  const interpretada = interpretarBusca(q);
  const efetivos = juntar(filtros, interpretada.filtros);
  const viaInterpretacao = filtrar(poses, efetivos, interpretada.resto);
  // Se a leitura "inteligente" zerou mas o texto puro acha algo (ex.: um nome
  // de pose que contém "deitado"), vale o texto puro.
  if (viaInterpretacao.length === 0 && q.trim()) {
    const viaTexto = filtrar(poses, filtros, q);
    if (viaTexto.length > 0) return { interpretada, efetivos: filtros, resto: q, resultados: viaTexto, sugestoes: [] };
  }
  const sugestoes = interpretada.reconhecidos.filter(
    (t, i, xs) =>
      !(filtros[t.faceta] as string[]).includes(t.valor) && xs.findIndex((o) => o.faceta === t.faceta && o.valor === t.valor) === i,
  );
  return { interpretada, efetivos, resto: interpretada.resto, resultados: viaInterpretacao, sugestoes };
}
