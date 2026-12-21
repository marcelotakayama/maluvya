import type { RepoLimites } from '../../../aplicacao/limites/portas.ts';
import { comoPapel, type Banco } from './banco.ts';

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
