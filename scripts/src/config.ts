import path from 'node:path';

/** Raiz do vault. Sobrescreva com MALUVYA_VAULT (ex.: em outra máquina). */
export const VAULT = process.env.MALUVYA_VAULT ?? 'G:/Meu Drive/Obsidian/segundo-cerebro/segundo-cerebro';

export const MALUVYA = path.join(VAULT, 'Maluvya');
export const VAULT_POSES = path.join(MALUVYA, 'Poses');
/** Uma pasta por idioma, uma nota por pose. */
export const VAULT_TRADUCOES = path.join(MALUVYA, 'Poses traduzidas');
export const VAULT_ILUSTRACOES = path.join(MALUVYA, 'Ilustracoes');
/** Atalhos das poses com ilustração ainda não revisadas (mantida por poses-a-revisar.ts). */
export const VAULT_REVISAR = path.join(MALUVYA, 'Poses a revisar');
export const INDICE_ILUSTRACOES = path.join(VAULT_ILUSTRACOES, 'Ilustracoes.md');
export const INDICE_POSES = path.join(VAULT_POSES, 'Poses.md');

export const REPO = path.resolve(import.meta.dirname, '..', '..');
/** Saída do sync. MALUVYA_SAIDA existe para os testes, que nunca tocam no conteúdo de verdade. */
export const GENERATED = process.env.MALUVYA_SAIDA ?? path.join(REPO, 'content', 'generated');
export const GENERATED_IMAGES = path.join(GENERATED, 'images');
export const POSES_JSON = path.join(GENERATED, 'poses.json');
export const TRADUCOES_JSON = path.join(GENERATED, 'traducoes.json');
export const IMAGES_TS = path.join(GENERATED, 'images.ts');
export const MANIFEST = path.join(GENERATED, 'images', 'manifest.json');

/**
 * Versão do algoritmo de `gerarAdesivo` (imagens.ts). Aumente sempre que mudar o resultado
 * dele (qualidade, blur, limiar...): entra no hash do nome dos WebP e força gerar de novo.
 * Mudanças em TAMANHOS já entram no hash sozinhas.
 */
export const VERSAO_ADESIVO = 1;

/** Tamanhos gerados (px, quadrado) e espessura da borda branca de adesivo. */
export const TAMANHOS = {
  card: { lado: 384, borda: 7 },
  full: { lado: 1024, borda: 16 },
} as const;
