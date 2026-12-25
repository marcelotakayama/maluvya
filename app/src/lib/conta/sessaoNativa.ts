import { Image } from 'expo-image';
import { Platform } from 'react-native';
import { chamarApi, type RespostaApi } from './api';
import { armazenamentoSeguro } from './armazenamento';
import type { RespostaRenovar } from '@maluvya/contrato';
import { apagarCopias } from '@/lib/copiaLocal';
import { apagarLembretes } from '@/lib/lembretes';
import { criarSessaoGuardada } from './sessaoGuardada';
import type { Perfil, SituacaoDuasEtapas, Tokens } from './tipos';

/**
 * Sessão do app nativo, guardada no SecureStore (Keystore no Android): os tokens e,
 * para abrir offline já com o nome, o último e-mail e perfil conhecidos.
 * A web não usa nada daqui: lá a sessão é cookie HttpOnly.
 */
export type SessaoGuardada = Tokens & { email: string; perfil: Perfil | null; aceitePendente?: boolean; duasEtapas?: SituacaoDuasEtapas };

const guardada = criarSessaoGuardada<SessaoGuardada>(armazenamentoSeguro, 'maluvya.sessao', () => {
  apagarCopias();
  void apagarLembretes();
  // As imagens do atendimento ficam só na memória.
  if (Platform.OS !== 'web') void Image.clearMemoryCache();
});

/**
 * Muda a cada saída. Guarde antes de um pedido e compare depois: se mudou, a resposta é de uma sessão
 * que a pessoa já encerrou.
 */
export const vezDaSessao = guardada.vez;
export const lerSessao = guardada.ler;
/** `vez`: a de quando o pedido começou. Se a pessoa saiu no meio, nada é gravado. */
export const gravarSessao = guardada.gravar;
/** Sai da conta neste aparelho: apaga os tokens e as cópias. */
export const apagarSessao = guardada.apagar;

/**
 * Chamada autenticada nas duas plataformas. Web: o cookie HttpOnly vai sozinho. Nativo: Bearer.
 * Se a pessoa saiu enquanto a resposta vinha, ela é descartada.
 */
export async function chamarComSessao<T>(rota: string, corpo?: unknown): Promise<RespostaApi<T>> {
  const vez = vezDaSessao();
  const r = await (Platform.OS === 'web' ? chamarApi<T>(rota, corpo) : chamarAutenticado<T>(rota, corpo));
  return vez === vezDaSessao() ? r : { ok: false, erro: 'sem_conexao' };
}

/**
 * Chamada autenticada: manda o token de acesso e, se a API responder 401, renova
 * uma vez com o de renovação e tenta de novo. Sem renovação possível, apaga a sessão.
 */
async function chamarAutenticado<T>(rota: string, corpo?: unknown): Promise<RespostaApi<T>> {
  const vez = vezDaSessao();
  const s = await lerSessao();
  if (!s) return { ok: false, erro: 'nao_autenticado' };
  const r = await chamarApi<T>(rota, corpo, s.acesso);
  if (r.ok || r.erro !== 'nao_autenticado') return r;
  const nova = await chamarApi<RespostaRenovar>('/contas/renovar', { renovacao: s.renovacao });
  if (vez !== vezDaSessao()) {
    // Saiu no meio da renovação: a sessão nova também precisa cair no servidor.
    if (nova.ok) await chamarApi('/contas/sair', {}, nova.dados.sessao.acesso);
    return { ok: false, erro: 'sem_conexao' };
  }
  if (!nova.ok) {
    if (nova.erro === 'nao_autenticado') await apagarSessao();
    return nova;
  }
  await gravarSessao({ ...s, ...nova.dados.sessao }, vez);
  return chamarApi<T>(rota, corpo, nova.dados.sessao.acesso);
}
