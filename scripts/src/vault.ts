import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { List, Root, RootContent } from 'mdast';
import { toString } from 'mdast-util-to-string';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { parse as parseYaml } from 'yaml';
import { normalizar } from '@maluvya/content';
import { INDICE_ILUSTRACOES, VAULT_ILUSTRACOES, VAULT_POSES } from './config.ts';

export interface Variacao {
  texto: string;
  /** Nome da nota apontada pelo wikilink, se houver. */
  alvo?: string;
}

export interface CorpoPose {
  passos: string[];
  cuidados?: string;
  variacoes: Variacao[];
}

export interface NotaPose {
  arquivo: string;
  /** Nome do arquivo sem .md: é o alvo dos wikilinks. */
  nomeNota: string;
  frontmatter: Record<string, unknown>;
  corpo: CorpoPose;
  /** PNGs embutidos no corpo com ![[...png]] (só o nome do arquivo). */
  imagensEmbutidas: string[];
  erroYaml?: string;
}

const FM_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
const WIKILINK_G = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/g;
const EMBED_PNG_G = /!\[\[([^\]|]+\.png)(?:\|[^\]]*)?\]\]/gi;

export function separarFrontmatter(src: string): { yaml: string | null; corpo: string } {
  const m = FM_RE.exec(src);
  if (!m) return { yaml: null, corpo: src };
  return { yaml: m[1] ?? '', corpo: src.slice(m[0].length) };
}

/** "Maluvya/Poses/Meio espacato" -> "Meio espacato" */
export const basenameWikilink = (alvo: string) => path.posix.basename(alvo.trim().replace(/\\/g, '/'));

/** Primeiro alvo de wikilink de um texto, ou undefined. */
export function alvoWikilink(s: string): string | undefined {
  const m = new RegExp(WIKILINK_G.source).exec(s);
  return m?.[1] ? basenameWikilink(m[1]) : undefined;
}

/** Troca `[[Alvo|Apelido]]` por "Apelido" e `[[Pasta/Alvo]]` por "Alvo", para exibir no app. */
export function textoSemWikilinks(s: string): string {
  return s.replace(WIKILINK_G, (_, alvo: string, apelido?: string) => apelido?.trim() || basenameWikilink(alvo));
}

function itensDeLista(nodes: RootContent[], ordenada?: boolean): string[] {
  return nodes
    .filter((n): n is List => n.type === 'list' && (ordenada === undefined || n.ordered === ordenada))
    .flatMap((l) => l.children.map((li) => toString(li, { includeImageAlt: false }).trim()))
    .filter(Boolean);
}

export function parsearCorpo(md: string): CorpoPose {
  const tree = unified().use(remarkParse).parse(md) as Root;
  const secoes = new Map<string, RootContent[]>();
  let atual: string | null = null;
  for (const node of tree.children) {
    if (node.type === 'heading') {
      atual = node.depth === 2 ? normalizar(toString(node)) : node.depth < 2 ? null : atual;
      if (node.depth === 2 && atual) secoes.set(atual, []);
      continue;
    }
    if (atual) secoes.get(atual)?.push(node);
  }

  const execucao = secoes.get('execucao') ?? secoes.get('passo a passo') ?? [];
  const cuidados = (secoes.get('cuidados') ?? [])
    .filter((n) => n.type === 'paragraph' || n.type === 'list')
    .map((n) =>
      n.type === 'list'
        ? itensDeLista([n])
            .map((i) => `• ${i}`)
            .join('\n')
        : toString(n).trim(),
    )
    .filter(Boolean)
    .join('\n\n');
  const variacoes = itensDeLista(secoes.get('variacoes') ?? []).map((texto) => ({
    texto,
    alvo: alvoWikilink(texto),
  }));

  return {
    passos: itensDeLista(execucao, true),
    cuidados: cuidados || undefined,
    variacoes,
  };
}

export async function lerNota(arquivo: string): Promise<NotaPose> {
  const src = await readFile(arquivo, 'utf8');
  const { yaml, corpo } = separarFrontmatter(src);
  let frontmatter: Record<string, unknown> = {};
  let erroYaml: string | undefined;
  try {
    // A lib `yaml` mantém datas como string (core schema), ao contrário do js-yaml.
    const parsed: unknown = yaml ? parseYaml(yaml) : {};
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) frontmatter = parsed as Record<string, unknown>;
  } catch (e) {
    erroYaml = (e as Error).message;
  }
  return {
    arquivo,
    nomeNota: path.basename(arquivo, '.md'),
    frontmatter,
    corpo: parsearCorpo(corpo),
    imagensEmbutidas: [...corpo.matchAll(EMBED_PNG_G)].map((m) => path.posix.basename((m[1] ?? '').replace(/\\/g, '/'))),
    erroYaml,
  };
}

/** Todas as notas de pose (ignora a nota-índice Poses.md e subpastas). */
export async function lerNotasPoses(): Promise<NotaPose[]> {
  const entradas = await readdir(VAULT_POSES, { withFileTypes: true });
  const arquivos = entradas
    .filter((e) => e.isFile() && e.name.endsWith('.md') && e.name !== 'Poses.md')
    .map((e) => path.join(VAULT_POSES, e.name))
    .sort();
  return Promise.all(arquivos.map(lerNota));
}

/** PNGs de primeiro nível em Ilustracoes/ (ignora _skill/). */
export async function listarIlustracoes(): Promise<string[]> {
  const entradas = await readdir(VAULT_ILUSTRACOES, { withFileTypes: true });
  return entradas
    .filter((e) => e.isFile() && e.name.toLowerCase().endsWith('.png'))
    .map((e) => e.name)
    .sort();
}

export interface EntradaIndiceIlustracao {
  data?: string;
  nome: string;
  sanscrito?: string;
  ingles?: string;
  arquivo: string;
  observacao?: string;
}

/**
 * Lê a lista de Ilustracoes.md. Formato de cada linha:
 * `- AAAA-MM-DD · Nome (Sânscrito · Inglês) · ![[...|80]] · \`arquivo.png\` · observação`
 */
export async function lerIndiceIlustracoes(): Promise<EntradaIndiceIlustracao[]> {
  const src = await readFile(INDICE_ILUSTRACOES, 'utf8');
  const out: EntradaIndiceIlustracao[] = [];
  for (const linha of src.split(/\r?\n/)) {
    const arquivo = /`([^`]+\.png)`/i.exec(linha)?.[1];
    if (!linha.startsWith('- ') || !arquivo) continue;
    const partes = linha.slice(2).split(' · ');
    const temData = /^\d{4}-\d{2}-\d{2}$/.test(partes[0]?.trim() ?? '');
    const titulo = (temData ? partes[1] : partes[0]) ?? '';
    // O título tem " · " dentro dos parênteses: reconstruímos até fechar o parêntese.
    const resto = linha.slice(linha.indexOf(titulo));
    const mTitulo = /^(.*?)\s*\(([^)]*)\)/.exec(resto);
    const nome = (mTitulo?.[1] ?? titulo).trim();
    const [sanscrito, ingles] = (mTitulo?.[2] ?? '').split(' · ').map((s) => s.trim() || undefined);
    const posArquivo = linha.indexOf(`\`${arquivo}\``) + arquivo.length + 2;
    const observacao =
      linha
        .slice(posArquivo)
        .replace(/^\s*·\s*/, '')
        .trim() || undefined;
    out.push({ data: temData ? partes[0]?.trim() : undefined, nome, sanscrito, ingles, arquivo, observacao });
  }
  return out;
}

/** Sânscrito comparável: sem "(variação...)", sem acento; "não se aplica" vira vazio. */
export function sanscritoComparavel(s: unknown): string | undefined {
  if (typeof s !== 'string') return undefined;
  const n = normalizar(s.replace(/\(.*?\)/g, ''));
  if (!n || n.startsWith('nao se aplica')) return undefined;
  return n.replace(/^variacao de /, '');
}
