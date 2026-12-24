import type { Auditoria } from '../../../aplicacao/auditoria/portas.ts';
import { comoPapel, type Banco } from './banco.ts';

/** Registro de ações dos admins. Só se acrescenta: nem a service_role altera ou apaga. */
export const criarRepoAuditoria = (sql: Banco): Auditoria => ({
  async registrar(adminId, acao, alvoId, detalhe = {}) {
    await comoPapel(
      sql,
      'service_role',
      null,
      (tx) => tx`
      insert into public.acoes_admin (admin_id, acao, alvo_id, detalhe) values (${adminId}, ${acao}, ${alvoId}, ${tx.json(detalhe)})`,
    );
  },
});
