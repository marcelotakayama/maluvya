import { idiomaAtual } from '@/lib/idioma';
import { urlApi } from './config';
import { codigoValido } from './mensagens';
import { fetchComPrazo } from './rede';
import type { Falha } from './tipos';

export type RespostaApi<T> = { ok: true; dados: T } | Falha;

/**
 * Chamada à API (`rota` com o caminho inteiro: `/contas/...`, `/admin/...`). Na web vai com `credentials: 'include'`
 * para levar e receber os cookies HttpOnly; no nativo, o token vai em `bearer`.
 */
export async function chamarApi<T>(rota: string, corpo?: unknown, bearer?: string): Promise<RespostaApi<T>> {
  if (!urlApi) return { ok: false, erro: 'sem_conexao' };
  // As mensagens da API vêm no idioma da tela.
  const cabecalhos: Record<string, string> = { 'Accept-Language': idiomaAtual() };
  if (corpo !== undefined) cabecalhos['Content-Type'] = 'application/json';
  if (bearer) cabecalhos.Authorization = `Bearer ${bearer}`;
  try {
    const r = await fetchComPrazo(`${urlApi}${rota}`, {
      method: corpo === undefined ? 'GET' : 'POST',
      credentials: 'include',
      headers: cabecalhos,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    const json = (await r.json().catch(() => null)) as (T & { erro?: string; campos?: Record<string, string> }) | null;
    if (!r.ok || !json) return { ok: false, erro: codigoValido(json?.erro), campos: json?.campos };
    return { ok: true, dados: json };
  } catch {
    return { ok: false, erro: 'sem_conexao' };
  }
}
