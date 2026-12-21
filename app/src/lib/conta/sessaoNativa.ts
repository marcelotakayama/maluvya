import { chamarApi, type RespostaApi } from './api';
import { armazenamentoSeguro } from './armazenamento';
import type { RespostaRenovar } from '@maluvya/contrato';
import type { Perfil, Tokens } from './tipos';

/**
 * Sessão do app nativo, guardada no SecureStore (Keystore no Android): os tokens e,
 * para abrir offline já com o nome, o último e-mail e perfil conhecidos.
 * A web não usa nada daqui: lá a sessão é cookie HttpOnly.
 */
export type SessaoGuardada = Tokens & { email: string; perfil: Perfil | null };

const CHAVE = 'maluvya.sessao';

export async function lerSessao(): Promise<SessaoGuardada | null> {
  try {
    const texto = await armazenamentoSeguro.getItem(CHAVE);
    return texto ? (JSON.parse(texto) as SessaoGuardada) : null;
  } catch {
    return null;
  }
}

export const gravarSessao = (s: SessaoGuardada): Promise<void> => armazenamentoSeguro.setItem(CHAVE, JSON.stringify(s));

export const apagarSessao = (): Promise<void> => armazenamentoSeguro.removeItem(CHAVE);

/**
 * Chamada autenticada: manda o token de acesso e, se a API responder 401, renova
 * uma vez com o de renovação e tenta de novo. Sem renovação possível, apaga a sessão.
 */
export async function chamarAutenticado<T>(rota: string, corpo?: unknown): Promise<RespostaApi<T>> {
  const s = await lerSessao();
  if (!s) return { ok: false, erro: 'nao_autenticado' };
  const r = await chamarApi<T>(rota, corpo, s.acesso);
  if (r.ok || r.erro !== 'nao_autenticado') return r;
  const nova = await chamarApi<RespostaRenovar>('/contas/renovar', { renovacao: s.renovacao });
  if (!nova.ok) {
    if (nova.erro === 'nao_autenticado') await apagarSessao();
    return nova;
  }
  await gravarSessao({ ...s, ...nova.dados.sessao });
  return chamarApi<T>(rota, corpo, nova.dados.sessao.acesso);
}
