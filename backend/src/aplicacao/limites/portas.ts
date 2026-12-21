/** Porta para a contagem de tentativas (implementada no Postgres). */
export type RepoLimites = {
  /** Conta uma tentativa se ainda couber na janela; false quando o limite já foi atingido. */
  consumir(chave: string, limite: number, janelaSegundos: number): Promise<boolean>;
  /** Zera a contagem de uma chave. */
  limpar(chave: string): Promise<void>;
};
