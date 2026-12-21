import { urlApi } from './config';
import { codigoValido } from './mensagens';
import { fetchComPrazo } from './rede';
import type { CodigoErro } from './tipos';

export type RespostaApi<T> = { ok: true; dados: T } | { ok: false; erro: CodigoErro };

/**
 * Chamada ao BFF de auth. Na web vai com `credentials: 'include'` para levar e
 * receber os cookies HttpOnly; o JS nunca vê o token.
 */
export async function chamarApi<T>(rota: string, corpo?: unknown): Promise<RespostaApi<T>> {
  if (!urlApi) return { ok: false, erro: 'sem_conexao' };
  try {
    const r = await fetchComPrazo(urlApi + rota, {
      method: corpo === undefined ? 'GET' : 'POST',
      credentials: 'include',
      headers: corpo === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    const json = (await r.json().catch(() => null)) as (T & { erro?: string }) | null;
    if (!r.ok || !json) return { ok: false, erro: codigoValido(json?.erro) };
    return { ok: true, dados: json };
  } catch {
    return { ok: false, erro: 'sem_conexao' };
  }
}
