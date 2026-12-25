import type { Idioma } from '../../../dominio/contas/tipos.ts';
import { MENSAGENS } from './mensagens.ts';

/** O app manda o idioma da tela em `Accept-Language`. Sem ele, ou em outro idioma, vale o português. */
export function idiomaDoPedido(req: Request): Idioma {
  const pedido = req.headers.get('accept-language')?.slice(0, 2).toLowerCase();
  return pedido === 'en' || pedido === 'es' ? pedido : 'pt';
}

/** O que varia numa mensagem: nomes entre aspas e números. */
const VARIAVEL = /".*"|\d+/g;

/** As regras escrevem em português. O que varia fica fora da chave (`#`) e volta na mesma ordem. */
export function traduzir(mensagem: string, idioma: Exclude<Idioma, 'pt'>): string {
  const valores = mensagem.match(VARIAVEL) ?? [];
  const achada = MENSAGENS[mensagem.replace(VARIAVEL, '#')]?.[idioma];
  return achada ? achada.replace(/#/g, () => valores.shift()!) : mensagem;
}

/** Traduz as mensagens de campo (`campos`) de uma resposta de erro; o resto passa igual. */
export function noIdioma(corpo: unknown, idioma: Idioma): unknown {
  const { erro, campos } = corpo as { erro?: string; campos?: Record<string, string> };
  if (idioma === 'pt' || !erro || !campos) return corpo;
  return { erro, campos: Object.fromEntries(Object.entries(campos).map(([campo, m]) => [campo, traduzir(m, idioma)])) };
}
