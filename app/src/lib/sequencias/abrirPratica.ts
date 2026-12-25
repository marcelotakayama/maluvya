import type { TipoPratica } from '@maluvya/contrato';
import type { Href } from 'expo-router';

/** Tela que pratica cada coisa: sequência da pessoa, pronta, recebida por link ou uma postura só. */
export function telaDePraticar(tipo: TipoPratica, alvo: string): Href {
  const params = { sequencia: { id: alvo }, pronta: { pronta: alvo }, compartilhada: { codigo: alvo }, postura: { pose: alvo } }[tipo];
  return { pathname: '/sequencia/praticar', params };
}
