import { z } from 'zod';

/**
 * Validação dos formulários, antes de chamar o servidor. As mesmas regras
 * valem de novo no BFF (supabase/functions/auth) e no banco: aqui é só para
 * responder rápido.
 */
const email = z.string().trim().min(1, 'Informe o e-mail.').email('Esse e-mail não parece válido.').max(254, 'E-mail longo demais.');

export const esquemaCadastro = z.object({
  nome: z.string().trim().min(1, 'Informe seu nome.').max(80, 'Use até 80 caracteres.'),
  email,
  senha: z.string().min(8, 'Use pelo menos 8 caracteres.').max(72, 'Use até 72 caracteres.'),
  maiorDeIdade: z.literal(true, { error: 'A conta é só para quem tem 18 anos ou mais.' }),
  aceite: z.literal(true, { error: 'Para criar a conta, aceite os Termos e a Política de Privacidade.' }),
});

export const esquemaEntrar = z.object({
  email,
  senha: z.string().min(1, 'Informe a senha.'),
});

export const esquemaCodigo = z.string().regex(/^\d{6}$/, 'O código tem 6 números.');

/** Primeira mensagem de erro de cada campo. */
export function errosPorCampo(erro: z.ZodError): Record<string, string> {
  const saida: Record<string, string> = {};
  for (const p of erro.issues) {
    const campo = String(p.path[0] ?? '');
    if (!saida[campo]) saida[campo] = p.message;
  }
  return saida;
}
