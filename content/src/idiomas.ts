import type { Pose, TraducaoPose } from './schema.ts';

/**
 * Idiomas do app. O português é o original: os textos do código são a própria chave, e o que não tem
 * tradução aparece em português.
 */
export const IDIOMAS = ['pt', 'en', 'es'] as const;
export type Idioma = (typeof IDIOMAS)[number];
export type IdiomaTraduzido = Exclude<Idioma, 'pt'>;

/** Cada idioma escrito nele mesmo, para a pessoa achar o seu. */
export const NOME_DO_IDIOMA: Record<Idioma, string> = { pt: 'Português', en: 'English', es: 'Español' };
/** Etiqueta completa, para datas, `lang` e buscadores. */
export const ETIQUETA_DO_IDIOMA: Record<Idioma, string> = { pt: 'pt-BR', en: 'en-US', es: 'es' };

/** Primeiro idioma do app na lista de preferências do aparelho ("en-GB", "es-419"); nenhum = português. */
export function idiomaPreferido(etiquetas: readonly (string | null | undefined)[]): Idioma {
  for (const e of etiquetas) {
    const achado = IDIOMAS.find((i) => i === e?.toLowerCase().split(/[-_]/)[0]);
    if (achado) return achado;
  }
  return 'pt';
}

/** `/en/pose/gato` -> `en`. Endereço sem idioma -> null. */
export const idiomaDoCaminho = (caminho: string): IdiomaTraduzido | null =>
  (/^\/(en|es)(?=\/|$)/.exec(caminho)?.[1] as IdiomaTraduzido | undefined) ?? null;

/** O endereço sem o idioma: `/en/pose/gato` -> `/pose/gato`. */
export const semIdioma = (caminho: string): string => caminho.replace(/^\/(en|es)(?=\/|$)/, '') || '/';

/** O endereço da mesma página noutro idioma. */
export const caminhoNoIdioma = (caminho: string, idioma: Idioma): string =>
  idioma === 'pt' ? semIdioma(caminho) : `/${idioma}${semIdioma(caminho)}`;

export type Valores = Record<string, unknown>;
/** Traduz um texto do app e preenche os `{campos}`. */
export type Traduzir = (texto: string, valores?: Valores) => string;

/** Troca cada `{campo}` pelo valor; o que não veio fica como está. */
export const preencher: Traduzir = (texto, valores = {}) =>
  texto.replace(/\{(\w+)\}/g, (inteiro, nome: string) => (Object.hasOwn(valores, nome) ? String(valores[nome]) : inteiro));

/** A postura no idioma pedido. Sem tradução, ou com texto que não bate com o original, fica em português. */
export function poseNoIdioma(pose: Pose, traducao: TraducaoPose | undefined): Pose {
  if (!traducao || traducao.passos.length !== pose.passos.length || traducao.variacoes.length !== pose.variacoes.length) return pose;
  const { variacoes, termosBusca, cuidados, ...textos } = traducao;
  return {
    ...pose,
    ...textos,
    cuidados: cuidados ?? pose.cuidados,
    // O português decide o que muda o comportamento: os dois lados e para onde cada variação leva.
    doisLados: trocaDeLado(pose),
    variacoes: pose.variacoes.map((v, i) => ({ ...v, texto: variacoes[i]! })),
    termosBusca: `${pose.termosBusca} ${termosBusca}`,
  };
}

/** A postura pede para repetir do outro lado? O passo a passo em português diz ("troque de lado"). */
export const trocaDeLado = (pose: Pick<Pose, 'passos' | 'doisLados'>): boolean =>
  pose.doisLados ?? pose.passos.some((p) => /\btroque\b/i.test(p));

type Par = readonly [en: string, es: string];
/** Rótulos do vocabulário, do início e dos lembretes. A busca entende todos, em qualquer idioma. */
export const ROTULOS_TRADUZIDOS: Readonly<Record<string, Par>> = {
  Alongamento: ['Stretching', 'Estiramiento'],
  Força: ['Strength', 'Fuerza'],
  Mobilidade: ['Mobility', 'Movilidad'],
  Equilíbrio: ['Balance', 'Equilibrio'],
  'Em pé': ['Standing', 'De pie'],
  Sentado: ['Seated', 'Sentado'],
  Ajoelhado: ['Kneeling', 'De rodillas'],
  Deitado: ['Lying down', 'Acostado'],
  'Apoio nas mãos': ['Hands on the floor', 'Apoyo en las manos'],
  'Na cadeira': ['On a chair', 'En la silla'],
  Pescoço: ['Neck', 'Cuello'],
  Ombros: ['Shoulders', 'Hombros'],
  Peito: ['Chest', 'Pecho'],
  'Braços e punhos': ['Arms and wrists', 'Brazos y muñecas'],
  Coluna: ['Spine', 'Columna'],
  Lombar: ['Lower back', 'Zona lumbar'],
  Abdômen: ['Abdomen', 'Abdomen'],
  Quadril: ['Hips', 'Cadera'],
  'Posterior de coxa': ['Back of the thigh', 'Parte posterior del muslo'],
  'Frente da coxa': ['Front of the thigh', 'Parte delantera del muslo'],
  'Parte interna da coxa': ['Inner thigh', 'Parte interna del muslo'],
  'Pernas e tornozelos': ['Legs and ankles', 'Piernas y tobillos'],
  Isquiotibiais: ['Hamstrings', 'Isquiotibiales'],
  Quadríceps: ['Quadriceps', 'Cuádriceps'],
  Glúteos: ['Glutes', 'Glúteos'],
  'Flexores do quadril': ['Hip flexors', 'Flexores de la cadera'],
  Adutores: ['Adductors', 'Aductores'],
  Abdutores: ['Abductors', 'Abductores'],
  Piriforme: ['Piriformis', 'Piriforme'],
  Panturrilha: ['Calves', 'Pantorrilla'],
  'Tibial anterior': ['Tibialis anterior', 'Tibial anterior'],
  Paravertebrais: ['Spinal erectors', 'Paravertebrales'],
  'Quadrado lombar': ['Quadratus lumborum', 'Cuadrado lumbar'],
  Abdominais: ['Abdominals', 'Abdominales'],
  Oblíquos: ['Obliques', 'Oblicuos'],
  'Grande dorsal': ['Lats', 'Dorsal ancho'],
  Trapézio: ['Trapezius', 'Trapecio'],
  Romboides: ['Rhomboids', 'Romboides'],
  Peitoral: ['Pectorals', 'Pectoral'],
  Deltoides: ['Deltoids', 'Deltoides'],
  Tríceps: ['Triceps', 'Tríceps'],
  Bíceps: ['Biceps', 'Bíceps'],
  Antebraços: ['Forearms', 'Antebrazos'],
  'Músculos do pescoço': ['Neck muscles', 'Músculos del cuello'],
  Intercostais: ['Intercostals', 'Intercostales'],
  Costas: ['Back', 'Espalda'],
  Pernas: ['Legs', 'Piernas'],
  'Pescoço e ombros': ['Neck and shoulders', 'Cuello y hombros'],
  'Depois do treino': ['After a workout', 'Después de entrenar'],
  'Em casa': ['At home', 'En casa'],
  'No trabalho': ['At work', 'En el trabajo'],
  'Na academia': ['At the gym', 'En el gimnasio'],
  Segunda: ['Monday', 'Lunes'],
  Terça: ['Tuesday', 'Martes'],
  Quarta: ['Wednesday', 'Miércoles'],
  Quinta: ['Thursday', 'Jueves'],
  Sexta: ['Friday', 'Viernes'],
  Sábado: ['Saturday', 'Sábado'],
  Domingo: ['Sunday', 'Domingo'],
  seg: ['Mon', 'lun'],
  ter: ['Tue', 'mar'],
  qua: ['Wed', 'mié'],
  qui: ['Thu', 'jue'],
  sex: ['Fri', 'vie'],
  sáb: ['Sat', 'sáb'],
  dom: ['Sun', 'dom'],
  'todos os dias': ['every day', 'todos los días'],
  'nenhum dia': ['no days', 'ningún día'],
  '{dias} e {ultimo}': ['{dias} and {ultimo}', '{dias} y {ultimo}'],
  '{dias} às {hora}': ['{dias} at {hora}', '{dias} a las {hora}'],
  '1 postura': ['1 pose', '1 postura'],
  '{n} posturas': ['{n} poses', '{n} posturas'],
  'no seu ritmo': ['at your own pace', 'a tu ritmo'],
};
