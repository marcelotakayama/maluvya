import { Platform } from 'react-native';

/**
 * Endereço da API de contas (ver app/.env.example). Vazio = conta indisponível:
 * a biblioteca funciona igual, só some o botão de conta.
 * - web: endereço próprio, no mesmo site da página (por causa do cookie);
 * - nativo: a Edge Function `api` (no Android, com o IP do PC na rede em dev).
 */
const API_WEB = (process.env.EXPO_PUBLIC_CONTA_API_WEB ?? '').replace(/\/$/, '');
const API_NATIVO = (process.env.EXPO_PUBLIC_CONTA_API ?? '').replace(/\/$/, '');

export const urlApi = Platform.OS === 'web' ? API_WEB : API_NATIVO;

export const contaDisponivel = Boolean(urlApi);
