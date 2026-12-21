import { comoPapel, type Banco } from '../infra/banco.ts';

export type RepoLimites = {
  /** Conta uma tentativa se ainda couber na janela; false quando o limite já foi atingido. */
  consumir(chave: string, limite: number, janelaSegundos: number): Promise<boolean>;
  /** Zera a contagem de uma chave. */
  limpar(chave: string): Promise<void>;
};

/** Tabela e funções só existem para a service_role (migration `limites_auth`). */
export function criarRepoLimites(sql: Banco): RepoLimites {
  return {
    async consumir(chave, limite, janelaSegundos) {
      const [linha] = await comoPapel(
        sql,
        'service_role',
        null,
        (tx) => tx`select public.consumir_limite(${chave}, ${limite}, ${janelaSegundos}) as permitido`,
      );
      return linha?.permitido === true;
    },
    async limpar(chave) {
      await comoPapel(sql, 'service_role', null, (tx) => tx`select public.limpar_limite(${chave})`);
    },
  };
}
