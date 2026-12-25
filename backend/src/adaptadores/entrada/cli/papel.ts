import * as papeis from '../../../aplicacao/papeis/index.ts';
import type { DepsPapeis } from '../../../aplicacao/papeis/index.ts';
import { esquemas, validar } from '../../../dominio/contas/regras.ts';
import { ehPapel, PAPEIS } from '../../../dominio/papeis/regras.ts';

export const USO = `uso: npm run papel -- <email> <${PAPEIS.join('|')}>`;

export type SaidaCli = { codigo: 0 | 1; mensagem: string };

/**
 * `npm run papel -- <email> <papel>`: troca de papel feita por quem tem acesso ao servidor
 * (é como nasce o primeiro admin). Só traduz argumentos e resultado; a regra é do caso de uso.
 */
export async function executarPapel(args: string[], deps: Pick<DepsPapeis, 'papeis'>): Promise<SaidaCli> {
  const [emailBruto, papel, ...resto] = args;
  if (resto.length > 0 || !emailBruto || !papel) return { codigo: 1, mensagem: USO };
  if (!ehPapel(papel)) return { codigo: 1, mensagem: `papel desconhecido: ${papel}\n${USO}` };
  const email = validar(esquemas.reenviar, { email: emailBruto });
  if (!email.ok) return { codigo: 1, mensagem: `e-mail inválido: ${emailBruto}` };

  const r = await papeis.definirPapelPeloSistema(deps, email.valor.email, papel);
  if (!r.ok && r.erro.codigo === 'ultimo_admin') {
    return { codigo: 1, mensagem: `${email.valor.email} é o único admin: promova outra conta antes` };
  }
  if (!r.ok) return { codigo: 1, mensagem: `nenhuma conta com o e-mail ${email.valor.email}` };
  const { anterior } = r.valor;
  return {
    codigo: 0,
    mensagem:
      anterior === papel
        ? `${r.valor.email} já era ${papel}`
        : `${r.valor.email}: ${anterior} -> ${papel} (sessões encerradas; a pessoa entra de novo)`,
  };
}
