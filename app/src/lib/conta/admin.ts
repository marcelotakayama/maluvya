import type { Papel, RespostaPapelTrocado, RespostaResumo, RespostaUsuarios } from '@maluvya/contrato';
import { Platform } from 'react-native';
import { chamarApi, type RespostaApi } from './api';
import { chamarAutenticado } from './sessaoNativa';

/**
 * Chamadas do painel de administração. Só transporte: quem confere se a pessoa é admin
 * é a API, a cada pedido. Web: cookie HttpOnly. Nativo: token do SecureStore, renovado se preciso.
 */
const chamar = <T>(rota: string, corpo?: unknown): Promise<RespostaApi<T>> =>
  Platform.OS === 'web' ? chamarApi<T>(rota, corpo) : chamarAutenticado<T>(rota, corpo);

export const carregarResumo = () => chamar<RespostaResumo>('/admin/resumo');

export const buscarUsuarios = (busca: string, pagina: number) =>
  chamar<RespostaUsuarios>(`/admin/usuarios?busca=${encodeURIComponent(busca)}&pagina=${pagina}`);

export const mudarPapel = (usuarioId: string, papel: Papel) =>
  chamar<RespostaPapelTrocado>('/admin/usuarios/papel', { usuarioId, papel });
