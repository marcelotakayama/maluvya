import { Platform } from 'react-native';

/**
 * Endereço da API de contas (ver app/.env.example). Vazio = conta indisponível: o app abre
 * numa tela de aviso, porque tudo exige conta.
 * - web: no mesmo site da página, por causa do cookie (dev: http://localhost:4000);
 * - nativo: o serviço da API (no Android em dev, com o IP do PC na rede).
 */
const API_WEB = (process.env.EXPO_PUBLIC_CONTA_API_WEB ?? '').replace(/\/$/, '');
const API_NATIVO = (process.env.EXPO_PUBLIC_CONTA_API ?? '').replace(/\/$/, '');

export const urlApi = Platform.OS === 'web' ? API_WEB : API_NATIVO;

export const contaDisponivel = Boolean(urlApi);
