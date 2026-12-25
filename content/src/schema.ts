import { z } from 'zod';
import { MUSCULO_KEYS, POSICAO_KEYS, REGIAO_KEYS, TIPO_KEYS } from './vocabulario.ts';

const texto = z.string().trim().min(1);
const listaDeTexto = z.array(texto).min(1);
const unicos = <T extends z.ZodType>(item: T) =>
  z
    .array(item)
    .min(1)
    .refine((xs) => new Set(xs).size === xs.length, 'Valores repetidos');

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** `[[Nota]]`, `[[Pasta/Nota]]` ou `[[Pasta/Nota|Apelido]]`. */
export const WIKILINK_RE = /^\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]$/;

export const wikilink = z.string().regex(WIKILINK_RE, 'Use um wikilink: "[[Nome da pose]]"');

/**
 * Frontmatter completo de uma pose, exigido quando `revisado: true`.
 * Campos do vault (tags, data, pasta, status) são aceitos e ignorados pelo app.
 * `status` pertence ao fluxo de posts; `revisado` é o portão do app.
 */
export const PoseFrontmatter = z.object({
  revisado: z.literal(true),
  slug: z.string().regex(SLUG_RE, 'slug em kebab-case, sem acento'),
  nome: texto,
  sanscrito: texto.optional(),
  nome_ingles: texto.optional(),
  apelidos: z.array(texto).optional(),
  musculos: unicos(z.enum(MUSCULO_KEYS)),
  regiao: unicos(z.enum(REGIAO_KEYS)),
  tipo: unicos(z.enum(TIPO_KEYS)),
  posicao: z.enum(POSICAO_KEYS),
  beneficios: listaDeTexto,
  contraindicacoes: listaDeTexto,
  imagem: z.string().regex(/^[a-z0-9-]+\.png$/, 'nome do arquivo em Ilustracoes/, ex.: postura-triangulo.png'),
  descricao_imagem: texto.optional(),
  relacionadas: z.array(wikilink).default([]),
});
export type PoseFrontmatter = z.infer<typeof PoseFrontmatter>;

/** Rascunho: qualquer subconjunto, desde que `revisado` não seja true. */
export const PoseRascunho = PoseFrontmatter.partial().extend({
  revisado: z.literal(false).optional(),
});

/** Partes do corpo da nota, extraídas das seções `## Execução`, `## Cuidados`, `## Variações`. */
export const PoseCorpo = z.object({
  passos: z.array(texto).min(1, 'A seção "## Execução" precisa de uma lista numerada'),
  cuidados: texto.optional(),
  variacoes: z.array(z.object({ texto, alvo: z.string().optional() })).default([]),
});
export type PoseCorpo = z.infer<typeof PoseCorpo>;

/** Pose publicada, como sai em content/generated/poses.json e como o app consome. */
export const Pose = z.object({
  slug: z.string().regex(SLUG_RE),
  nome: texto,
  sanscrito: texto.optional(),
  musculos: z.array(z.enum(MUSCULO_KEYS)).min(1),
  regiao: z.array(z.enum(REGIAO_KEYS)).min(1),
  tipo: z.array(z.enum(TIPO_KEYS)).min(1),
  posicao: z.enum(POSICAO_KEYS),
  beneficios: listaDeTexto,
  contraindicacoes: listaDeTexto,
  cuidados: texto.optional(),
  passos: listaDeTexto,
  variacoes: z.array(z.object({ texto, slug: z.string().regex(SLUG_RE).optional() })),
  relacionadas: z.array(z.string().regex(SLUG_RE)),
  descricaoImagem: texto,
  /** Texto normalizado (sem acento, minúsculo) usado pela busca: nomes, apelidos, inglês. */
  termosBusca: z.string(),
  /** Só em pose traduzida: se o original pede para repetir do outro lado. */
  doisLados: z.boolean().optional(),
});
export type Pose = z.infer<typeof Pose>;

/** Idiomas além do português, que é o original. */
export const IDIOMAS_TRADUZIDOS = ['en', 'es'] as const;

/** Frontmatter da nota de tradução de uma pose. O resto do texto vem das seções do corpo. */
export const TraducaoFrontmatter = z.object({
  slug: z.string().regex(SLUG_RE),
  nome: texto,
  apelidos: z.array(texto).default([]),
  beneficios: listaDeTexto,
  contraindicacoes: listaDeTexto,
  descricao_imagem: texto,
  /** Impressão do texto em português que foi traduzido. */
  origem: z.string().regex(/^[0-9a-f]{8}$/),
});

/** Os textos de uma pose noutro idioma, na mesma ordem do português. */
export interface TraducaoPose {
  nome: string;
  beneficios: string[];
  contraindicacoes: string[];
  cuidados?: string;
  passos: string[];
  variacoes: string[];
  descricaoImagem: string;
  termosBusca: string;
}

// Sem data de geração: o JSON é commitado e precisa ser determinístico para o diff ser legível.
export const Catalogo = z
  .object({
    versao: z.literal(1),
    poses: z.array(Pose),
  })
  .superRefine((c, ctx) => {
    const slugs = new Set(c.poses.map((p) => p.slug));
    if (slugs.size !== c.poses.length) ctx.addIssue({ code: 'custom', message: 'slug duplicado' });
    for (const p of c.poses) {
      for (const r of [...p.relacionadas, ...p.variacoes.flatMap((v) => (v.slug ? [v.slug] : []))]) {
        if (!slugs.has(r)) {
          ctx.addIssue({ code: 'custom', message: `${p.slug} aponta para pose inexistente: ${r}` });
        }
      }
    }
  });
export type Catalogo = z.infer<typeof Catalogo>;
