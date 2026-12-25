import type { RespostaChamados, RespostaPendencias } from '@maluvya/contrato';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useConta } from '@/lib/conta/ContaProvider';
import { useRecarregarAoFocar } from '@/lib/useRecurso';

type Novidades = { respostas: number; pendencias: RespostaPendencias | null; recarregar: () => Promise<void> };
const Contexto = createContext<Novidades | null>(null);

/** Respostas do atendimento ainda não vistas e, para admin, o que espera no painel. Falha é ignorada: é só um aviso. */
export function NovidadesProvider({ children }: { children: ReactNode }) {
  const { estado, chamar } = useConta();
  const admin = estado.status === 'logado' && estado.perfil?.papel === 'admin' && estado.duasEtapas === 'confirmado';
  const [respostas, setRespostas] = useState(0);
  const [pendencias, setPendencias] = useState<RespostaPendencias | null>(null);

  const logado = estado.status === 'logado';
  const recarregar = useCallback(async () => {
    if (!logado) return;
    const [meus, painel] = await Promise.all([
      chamar<RespostaChamados>('/suporte/chamados'),
      admin ? chamar<RespostaPendencias>('/admin/pendencias') : null,
    ]);
    if (meus.ok) setRespostas(meus.dados.chamados.filter((c) => c.novidade).length);
    if (painel?.ok) setPendencias(painel.dados);
  }, [chamar, admin, logado]);

  const valor = useMemo(() => ({ respostas, pendencias, recarregar }), [respostas, pendencias, recarregar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

/** Confere de novo sempre que a tela que usa volta a aparecer. */
export function useNovidades() {
  const c = useContext(Contexto);
  if (!c) throw new Error('useNovidades fora do NovidadesProvider');
  useRecarregarAoFocar(c.recarregar);
  return { respostas: c.respostas, pendencias: c.pendencias, painel: (c.pendencias?.chamados ?? 0) + (c.pendencias?.publicacoes ?? 0) };
}
