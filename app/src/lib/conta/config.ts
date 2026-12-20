import { Platform } from 'react-native';

/**
 * Endereços do servidor de contas (ver app/.env.example). Vazios = conta
 * indisponível: a biblioteca funciona igual, só some o botão de conta.
 */
const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').replace(/\/$/, '');
const SUPABASE_CHAVE = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
const API_WEB = (process.env.EXPO_PUBLIC_CONTA_API_WEB ?? '').replace(/\/$/, '');

export const configNativa =
  Platform.OS !== 'web' && SUPABASE_URL && SUPABASE_CHAVE ? { url: SUPABASE_URL, chave: SUPABASE_CHAVE } : null;

/** BFF de auth: na web, endereço próprio (precisa ser o mesmo site da página, por causa do cookie). */
export const urlApi = Platform.OS === 'web' ? API_WEB : SUPABASE_URL ? `${SUPABASE_URL}/functions/v1/auth` : '';

export const contaDisponivel = Platform.OS === 'web' ? Boolean(API_WEB) : Boolean(configNativa);
