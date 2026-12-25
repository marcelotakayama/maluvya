import { chaveDoLimite, type TipoLimite } from '../../dominio/limites/regras.ts';
import { nomeDoErro } from '../log.ts';
import type { RepoLimites } from './portas.ts';

export type { TipoLimite, TipoTentativa } from '../../dominio/limites/regras.ts';
export type { RepoLimites } from './portas.ts';

/**
 * Limite de tentativas (API pública do contexto). O Auth só limita por IP, e pela
 * API todo mundo chega com o IP do serviço; por isso o limite próprio, por IP e por e-mail.
 */
export type Limites = {
  /** true = pode seguir. Se o limite não puder ser conferido, recusa (falha fechada). */
  consumir(tipo: TipoLimite, valor: string, limite: number, janelaSegundos?: number): Promise<boolean>;
  /** Zera a contagem (login ou código certos não contam como falha). Erro aqui não derruba o pedido. */
  limpar(tipo: TipoLimite, valor: string): Promise<void>;
};

export function criarLimites(repo: RepoLimites, janelaSegundos: number): Limites {
  return {
    async consumir(tipo, valor, limite, janela = janelaSegundos) {
      try {
        return await repo.consumir(await chaveDoLimite(tipo, valor), limite, janela);
      } catch (e) {
        console.error('limite: falha ao conferir', nomeDoErro(e));
        return false;
      }
    },
    async limpar(tipo, valor) {
      try {
        await repo.limpar(await chaveDoLimite(tipo, valor));
      } catch (e) {
        console.error('limite: falha ao limpar', nomeDoErro(e));
      }
    },
  };
}
