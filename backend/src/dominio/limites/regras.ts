import { hashHex } from '../compartilhado/cripto.ts';

/**
 * O que conta tentativas de uma conta. `email`: senha. `codigo`: código por e-mail. `recuperacao` é
 * separado: quem travou o login errando a senha ainda pode redefini-la. `fator`: código do
 * autenticador. `envio`: e-mails mandados para um endereço.
 */
export type TipoTentativa = 'email' | 'codigo' | 'recuperacao' | 'fator' | 'envio';

/** `-conta`: a soma de todos os IPs. `troca`: pedidos de troca de e-mail. `codigo-fator`: código já usado. */
export type TipoLimite = 'ip' | 'troca' | 'codigo-fator' | TipoTentativa | `${TipoTentativa}-conta`;

/** Chave guardada no banco: SHA-256 de `tipo:valor`, nunca o e-mail ou o IP em claro. */
export const chaveDoLimite = (tipo: TipoLimite, valor: string): Promise<string> => hashHex('SHA-256', `${tipo}:${valor}`);

/**
 * IP como conta nos limites. Em IPv6 vale a rede /64, que é o que um cliente recebe: pelo endereço
 * inteiro, uma pessoa só teria contas sem fim. IPv4 escrito como IPv6 (`::ffff:`) vira IPv4.
 */
export function redeDoIp(ip: string): string {
  const v4 = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)?.[1];
  if (v4) return v4;
  const endereco = ip.split('%')[0]!.toLowerCase();
  if (!endereco.includes(':') || !URL.canParse(`http://[${endereco}]/`)) return ip;
  // A URL escreve cada grupo da forma mais curta: o mesmo endereço dá sempre o mesmo texto.
  const [inicio = '', fim] = new URL(`http://[${endereco}]/`).hostname.slice(1, -1).split('::');
  const antes = inicio ? inicio.split(':') : [];
  const depois = fim ? fim.split(':') : [];
  const zeros = Array<string>(8 - antes.length - depois.length).fill('0');
  return `${[...antes, ...zeros, ...depois].slice(0, 4).join(':')}::/64`;
}
