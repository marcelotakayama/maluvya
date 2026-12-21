import { hashHex } from '../compartilhado/cripto.ts';

export type TipoLimite = 'ip' | 'email';

/** Chave guardada no banco: SHA-256 de `tipo:valor`, nunca o e-mail ou o IP em claro. */
export const chaveDoLimite = (tipo: TipoLimite, valor: string): Promise<string> => hashHex('SHA-256', `${tipo}:${valor}`);
