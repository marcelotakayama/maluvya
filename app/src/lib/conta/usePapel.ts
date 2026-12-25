import { useConta } from './ContaProvider';

/** O que mostrar conforme o papel. Quem decide de verdade é a API. */
export function usePapel(): { ensina: boolean; admin: boolean } {
  const { estado } = useConta();
  const papel = estado.status === 'logado' ? estado.perfil?.papel : undefined;
  return { ensina: papel === 'professor' || papel === 'admin', admin: papel === 'admin' };
}
