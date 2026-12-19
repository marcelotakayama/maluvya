/**
 * Vocabulário controlado das poses. As chaves (slugs) são o que vai no
 * frontmatter das notas do vault; os valores são os rótulos exibidos no app.
 * Acrescentar um termo aqui é o único jeito de aceitar um valor novo no schema.
 */

export const DIFICULDADES = {
  iniciante: 'Iniciante',
  intermediario: 'Intermediário',
  avancado: 'Avançado',
} as const;

export const TIPOS = {
  alongamento: 'Alongamento',
  forca: 'Força',
  mobilidade: 'Mobilidade',
  equilibrio: 'Equilíbrio',
} as const;

export const POSICOES = {
  'em-pe': 'Em pé',
  sentado: 'Sentado',
  ajoelhado: 'Ajoelhado',
  deitado: 'Deitado',
  'apoio-nas-maos': 'Apoio nas mãos',
  'na-cadeira': 'Na cadeira',
} as const;

export const REGIOES = {
  pescoco: 'Pescoço',
  ombros: 'Ombros',
  peito: 'Peito',
  'bracos-e-punhos': 'Braços e punhos',
  coluna: 'Coluna',
  lombar: 'Lombar',
  abdomen: 'Abdômen',
  quadril: 'Quadril',
  'posterior-de-coxa': 'Posterior de coxa',
  'frente-da-coxa': 'Frente da coxa',
  'parte-interna-da-coxa': 'Parte interna da coxa',
  'pernas-e-tornozelos': 'Pernas e tornozelos',
} as const;

export const MUSCULOS = {
  isquiotibiais: 'Isquiotibiais',
  quadriceps: 'Quadríceps',
  gluteos: 'Glúteos',
  'flexores-do-quadril': 'Flexores do quadril',
  adutores: 'Adutores',
  abdutores: 'Abdutores',
  piriforme: 'Piriforme',
  panturrilha: 'Panturrilha',
  'tibial-anterior': 'Tibial anterior',
  paravertebrais: 'Paravertebrais',
  'quadrado-lombar': 'Quadrado lombar',
  abdominais: 'Abdominais',
  obliquos: 'Oblíquos',
  'grande-dorsal': 'Grande dorsal',
  trapezio: 'Trapézio',
  romboides: 'Romboides',
  peitoral: 'Peitoral',
  deltoides: 'Deltoides',
  triceps: 'Tríceps',
  biceps: 'Bíceps',
  antebracos: 'Antebraços',
  'musculos-do-pescoco': 'Músculos do pescoço',
  intercostais: 'Intercostais',
} as const;

type Chaves<T> = [keyof T & string, ...(keyof T & string)[]];
const chaves = <T extends object>(o: T) => Object.keys(o) as Chaves<T>;

export const DIFICULDADE_KEYS = chaves(DIFICULDADES);
export const TIPO_KEYS = chaves(TIPOS);
export const POSICAO_KEYS = chaves(POSICOES);
export const REGIAO_KEYS = chaves(REGIOES);
export const MUSCULO_KEYS = chaves(MUSCULOS);

export type Dificuldade = keyof typeof DIFICULDADES;
export type Tipo = keyof typeof TIPOS;
export type Posicao = keyof typeof POSICOES;
export type Regiao = keyof typeof REGIOES;
export type Musculo = keyof typeof MUSCULOS;
