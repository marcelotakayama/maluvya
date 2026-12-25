import { z } from 'zod';
import type { Papel } from '../papeis/regras.ts';
import { pareceOficial } from '../publicacoes/regras.ts';

/** O que os outros veem. `oculto`: um admin tirou do ar. */
export type PerfilPublico = { id: string; nome: string; apresentacao: string; papel: Papel; oculto: boolean };
export type DadosPerfil = { nome: string; apresentacao: string; visivel: boolean };
export type MeuPerfil = DadosPerfil & { id: string; oculto: boolean };

const SEM_NOME = 'Escreva o nome que vai aparecer.';
const PERFIL_INVALIDO = { error: 'Perfil inválido.' };

/** Endereço, e-mail ou telefone: perfil não é lugar de anúncio nem de contato de pessoa para pessoa. */
export const temContato = (texto: string): boolean =>
  /https?:|www\.|@|\b[\w-]+\.(com|net|org|br|app|io|me|link|site|online)\b/i.test(texto) || /(\d[\s().-]*){8,}/.test(texto);

export const esquemasPerfis = {
  salvar: z.object({
    nome: z
      .string({ error: SEM_NOME })
      .trim()
      .min(1, SEM_NOME)
      .max(80, 'Use até 80 caracteres.')
      .refine((n) => !pareceOficial(n), 'Este nome parece o do Maluvya. Escolha outro.')
      .refine((n) => !temContato(n), 'Use só o nome, sem links nem contatos.'),
    apresentacao: z
      .string({ error: 'Apresentação inválida.' })
      .trim()
      .max(300, 'Use até 300 caracteres.')
      .refine((t) => !temContato(t), 'Tire links, e-mails e telefones.'),
    visivel: z.boolean({ error: 'Escolha se o perfil aparece.' }),
  }),
  ler: z.object({ id: z.uuid(PERFIL_INVALIDO) }),
  ocultar: z.object({ id: z.uuid(PERFIL_INVALIDO), oculto: z.boolean(PERFIL_INVALIDO) }),
};
