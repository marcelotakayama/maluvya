import { juntarPraticas, tirarPratica } from '@maluvya/content';
import type { Ajudou, Pratica, RespostaOk, RespostaPratica, RespostaPraticas } from '@maluvya/contrato';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useConta } from '@/lib/conta/ContaProvider';
import type { CodigoErro, Resultado } from '@/lib/conta/tipos';
import { usePreferencias } from '@/lib/conta/usePreferencias';
import { gravarCopia, lerCopia } from '@/lib/copiaLocal';
import type { Recurso } from '@/lib/useRecurso';

const VAZIO: RespostaPraticas = { dias: [], recentes: [] };

type Historico = {
  /** Vale para todos, até a pessoa desligar. */
  ligado: boolean;
  recurso: Pick<Recurso<RespostaPraticas>, 'dados' | 'erro' | 'recarregar'>;
  /** Guarda uma prática. Sem internet, ela espera no aparelho. Repetir a mesma não duplica. */
  registrar: (p: Pratica) => void;
  /** "Esta prática ajudou?" */
  avaliar: (id: string, ajudou: Ajudou) => Promise<Resultado>;
  excluir: (id: string) => Promise<Resultado>;
  limpar: () => Promise<Resultado>;
};

const Contexto = createContext<Historico | null>(null);

export function useHistorico(): Historico {
  const c = useContext(Contexto);
  if (!c) throw new Error('useHistorico fora do HistoricoProvider');
  return c;
}

/** Histórico de práticas. A API é a dona; o que ela ainda não recebeu já aparece na tela. */
export function HistoricoProvider({ email, children }: { email: string | null; children: ReactNode }) {
  const { chamar } = useConta();
  const ligado = usePreferencias().historico !== false;
  const [salvas, setSalvas] = useState<RespostaPraticas | null>(null);
  const [pendentes, setPendentes] = useState<Pratica[]>([]);
  const [erro, setErro] = useState<CodigoErro | null>(null);
  const fila = useRef<Pratica[]>([]);
  const enviando = useRef<Promise<void> | null>(null);

  const mudarFila = useCallback(
    (nova: Pratica[]) => {
      fila.current = nova;
      setPendentes(nova);
      if (email) void gravarCopia('praticasPendentes', email, nova);
    },
    [email],
  );

  const esvaziar = useCallback(async () => {
    while (fila.current[0]) {
      const p = fila.current[0];
      const r = await chamar<RespostaPratica>('/praticas/registrar', p);
      // Só a prática que a API nunca vai aceitar sai da fila; o resto espera a próxima vez.
      if (!r.ok && r.erro !== 'dados_invalidos') break;
      mudarFila(fila.current.filter((x) => x.id !== p.id));
      if (r.ok && r.dados.guardada) setSalvas((s) => juntarPraticas(s ?? VAZIO, [p]));
    }
  }, [chamar, mudarFila]);
  /** Um envio por vez; quem chama no meio espera o que já começou. */
  const enviar = useCallback(() => (enviando.current ??= esvaziar().finally(() => (enviando.current = null))), [esvaziar]);

  const recarregar = useCallback(async () => {
    if (!email || !ligado) return;
    await enviar();
    const r = await chamar<RespostaPraticas>('/praticas');
    setErro(r.ok ? null : r.erro);
    if (r.ok) setSalvas(r.dados);
  }, [chamar, email, enviar, ligado]);

  useEffect(() => {
    if (!email || !ligado) return;
    let vivo = true;
    void (async () => {
      const [copia, esperando] = await Promise.all([lerCopia('praticas', email), lerCopia('praticasPendentes', email)]);
      if (!vivo) return;
      if (copia) setSalvas((s) => s ?? copia);
      const novas = (esperando ?? []).filter((p) => !fila.current.some((x) => x.id === p.id));
      if (novas.length) mudarFila([...novas, ...fila.current]);
      await recarregar();
    })();
    return () => {
      vivo = false;
    };
  }, [email, ligado, mudarFila, recarregar]);

  useEffect(() => {
    if (email && salvas) void gravarCopia('praticas', email, salvas);
  }, [email, salvas]);

  const registrar = useCallback(
    (p: Pratica) => {
      if (fila.current.some((x) => x.id === p.id)) return;
      mudarFila([...fila.current, p]);
      void enviar();
    },
    [enviar, mudarFila],
  );

  const avaliar = useCallback(
    async (id: string, ajudou: Ajudou): Promise<Resultado> => {
      await enviar();
      // Sem internet, a resposta vai junto com a prática que espera no aparelho.
      if (fila.current.some((p) => p.id === id)) {
        mudarFila(fila.current.map((p) => (p.id === id ? { ...p, ajudou } : p)));
        return { ok: true };
      }
      const r = await chamar<RespostaOk>('/praticas/avaliar', { id, ajudou });
      return r.ok ? { ok: true } : r;
    },
    [chamar, enviar, mudarFila],
  );

  const excluir = useCallback(
    async (id: string): Promise<Resultado> => {
      const r = await chamar<RespostaOk>('/praticas/excluir', { id });
      if (!r.ok) return r;
      mudarFila(fila.current.filter((p) => p.id !== id));
      setSalvas((s) => s && tirarPratica(s, id));
      return { ok: true };
    },
    [chamar, mudarFila],
  );

  const limpar = useCallback(async (): Promise<Resultado> => {
    const r = await chamar<RespostaOk>('/praticas/limpar', {});
    if (!r.ok) return r;
    mudarFila([]);
    setSalvas(VAZIO);
    return { ok: true };
  }, [chamar, mudarFila]);

  const valor = useMemo(() => {
    const dados = salvas || pendentes.length ? juntarPraticas(salvas ?? VAZIO, pendentes) : null;
    return { ligado, recurso: { dados, erro, recarregar }, registrar, avaliar, excluir, limpar };
  }, [ligado, salvas, pendentes, erro, recarregar, registrar, avaliar, excluir, limpar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
