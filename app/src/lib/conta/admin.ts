import type { Papel, RespostaPapelTrocado, RespostaResumo, RespostaUsuarios } from '@maluvya/contrato';
import { chamarComSessao as chamar } from './sessaoNativa';

/**
 * Chamadas do painel de administração. Só transporte: quem confere se a pessoa é admin
 * é a API, a cada pedido.
 */

export const carregarResumo = () => chamar<RespostaResumo>('/admin/resumo');

export const buscarUsuarios = (busca: string, pagina: number) =>
  chamar<RespostaUsuarios>(`/admin/usuarios?busca=${encodeURIComponent(busca)}&pagina=${pagina}`);

export const mudarPapel = (usuarioId: string, papel: Papel) =>
  chamar<RespostaPapelTrocado>('/admin/usuarios/papel', { usuarioId, papel });
