import { removerDuasEtapasPeloSistema, type DepsPapeis } from '../../../aplicacao/papeis/index.ts';
import { esquemas, validar } from '../../../dominio/contas/regras.ts';
import type { SaidaCli } from './papel.ts';

export const USO = 'uso: npm run duas-etapas:remover -- <email>';

/** `npm run duas-etapas:remover -- <email>`: para quem perdeu o aplicativo autenticador. */
export async function executarRemocao(args: string[], deps: Pick<DepsPapeis, 'papeis'>): Promise<SaidaCli> {
  if (args.length !== 1) return { codigo: 1, mensagem: USO };
  const v = validar(esquemas.reenviar, { email: args[0] });
  if (!v.ok) return { codigo: 1, mensagem: `e-mail inválido: ${args[0]}` };
  const { email } = v.valor;
  const r = await removerDuasEtapasPeloSistema(deps, email);
  if (!r.ok) return { codigo: 1, mensagem: `nenhuma conta com o e-mail ${email}` };
  return { codigo: 0, mensagem: `${email}: duas etapas removidas (sessões encerradas; a pessoa entra e ativa de novo)` };
}
