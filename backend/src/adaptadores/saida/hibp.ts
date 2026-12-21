import type { VerificadorSenha } from '../../aplicacao/contas/portas.ts';
import { hashHex } from '../../dominio/compartilhado/cripto.ts';
import { sufixoNaLista } from '../../dominio/contas/regras.ts';

const HIBP = 'https://api.pwnedpasswords.com/range/';

/**
 * Senha vazada pelo Have I Been Pwned, por k-anonimato: só os 5 primeiros caracteres
 * do SHA-1 saem daqui. Se o serviço não responder, o cadastro segue.
 */
export function criarVerificadorHibp(f: typeof fetch, prazoMs = 3000): VerificadorSenha {
  return {
    async vazada(senha) {
      try {
        const hash = (await hashHex('SHA-1', senha)).toUpperCase();
        const r = await f(HIBP + hash.slice(0, 5), {
          headers: { 'Add-Padding': 'true' },
          signal: AbortSignal.timeout(prazoMs),
        });
        if (!r.ok) return false;
        return sufixoNaLista(await r.text(), hash.slice(5));
      } catch {
        console.warn('cadastro: checagem de senha vazada indisponível');
        return false;
      }
    },
  };
}
