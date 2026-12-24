import { hashHex } from '../compartilhado/cripto.ts';

/** `recuperacao` é separado de `email`: quem travou o login errando a senha ainda pode redefini-la. `fator`: código do autenticador. */
export type TipoLimite = 'ip' | 'email' | 'recuperacao' | 'fator';

/** Chave guardada no banco: SHA-256 de `tipo:valor`, nunca o e-mail ou o IP em claro. */
export const chaveDoLimite = (tipo: TipoLimite, valor: string): Promise<string> => hashHex('SHA-256', `${tipo}:${valor}`);
