import type { Preferencias } from '@maluvya/contrato';
import { useConta } from './ContaProvider';

const NENHUMA: Preferencias = {};

/** O que a pessoa escolheu (perguntas do primeiro acesso, histórico). Sem conta, nada. */
export function usePreferencias(): Preferencias {
  const { estado } = useConta();
  return (estado.status === 'logado' && estado.perfil?.preferencias) || NENHUMA;
}
