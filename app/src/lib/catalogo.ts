import { Catalogo, poseNoIdioma, type Idioma, type IdiomaTraduzido, type Pose, type TraducaoPose } from '@maluvya/content';
import dados from '@maluvya/content/generated/poses.json';
import traducoes from '@maluvya/content/generated/traducoes.json';
import { idiomaAtual } from '@/lib/idioma';

/**
 * Catálogo embutido no app (offline-first). Validado uma vez na carga: se o JSON gerado
 * estiver fora do schema, o erro aparece no desenvolvimento em vez de virar tela quebrada.
 */
const original: Catalogo = Catalogo.parse(dados);
const TRADUCOES = traducoes as Record<IdiomaTraduzido, Record<string, TraducaoPose>>;

type NoIdioma = { poses: readonly Pose[]; porSlug: ReadonlyMap<string, Pose> };
const montados: Partial<Record<Idioma, NoIdioma>> = {};

/** As posturas num idioma, montadas no primeiro uso. */
function em(idioma: Idioma): NoIdioma {
  const montar = (): NoIdioma => {
    const poses = idioma === 'pt' ? original.poses : original.poses.map((p) => poseNoIdioma(p, TRADUCOES[idioma][p.slug]));
    return { poses, porSlug: new Map(poses.map((p) => [p.slug, p])) };
  };
  return (montados[idioma] ??= montar());
}

/** As posturas no idioma da tela. Leia na hora de desenhar. */
export const catalogo = {
  get poses(): readonly Pose[] {
    return em(idiomaAtual()).poses;
  },
};

export const poseEm = (slug: string, idioma: Idioma): Pose | undefined => em(idioma).porSlug.get(slug);
export const poseDoSlug = (slug: string): Pose | undefined => poseEm(slug, idiomaAtual());
