import { Catalogo, type Pose } from '@maluvya/content';
import dados from '@maluvya/content/generated/poses.json';

/**
 * Catálogo embutido no app (offline-first). Validado uma vez na carga: se o JSON gerado
 * estiver fora do schema, o erro aparece no desenvolvimento em vez de virar tela quebrada.
 */
export const catalogo: Catalogo = Catalogo.parse(dados);

const porSlug = new Map<string, Pose>(catalogo.poses.map((p) => [p.slug, p]));
export const poseDoSlug = (slug: string): Pose | undefined => porSlug.get(slug);
