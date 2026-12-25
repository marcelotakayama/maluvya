import { ehFavorito, mudarFavoritos, type MudancaFavorito } from '@maluvya/content';
import type { Favoritos, RespostaFavoritos, RespostaOk, TipoFavorito } from '@maluvya/contrato';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO } from '@/lib/conta/mensagens';
import type { CodigoErro } from '@/lib/conta/tipos';
import { gravarCopia, lerCopia } from '@/lib/copiaLocal';
import type { Recurso } from '@/lib/useRecurso';
import { t } from '@/lib/idioma';

const NENHUM: Favoritos = { posturas: [], prontas: [] };

type Valor = {
  recurso: Pick<Recurso<Favoritos>, 'dados' | 'erro' | 'recarregar'>;
  favorito: (tipo: TipoFavorito, id: string) => boolean;
  mudar: (m: MudancaFavorito) => void;
  /** Por que a última mudança não foi salva. */
  aviso: string | null;
};

const Contexto = createContext<Valor | null>(null);

export function useFavoritos(): Valor {
  const c = useContext(Contexto);
  if (!c) throw new Error('useFavoritos fora do FavoritosProvider');
  return c;
}

/**
 * Favoritos de quem está logado. O coração muda na hora e a API confirma depois: se ela recusar,
 * ele volta e aparece um aviso. No celular, a cópia no aparelho mostra a lista sem internet.
 */
export function FavoritosProvider({ email, children }: { email: string | null; children: ReactNode }) {
  const { chamar } = useConta();
  /** O que a API (ou a cópia no aparelho) disse por último. */
  const [salvos, setSalvos] = useState<Favoritos | null>(null);
  /** Mudanças que a API ainda não confirmou. */
  const [pendentes, setPendentes] = useState<MudancaFavorito[]>([]);
  const [erro, setErro] = useState<CodigoErro | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  /** Uma mudança por vez: dois toques seguidos chegam à API na ordem em que foram feitos. */
  const fila = useRef<Promise<unknown>>(Promise.resolve());

  /** Já há uma lista para receber as mudanças? */
  const temLista = useRef(false);

  const guardar = useCallback((f: Favoritos) => {
    temLista.current = true;
    setSalvos(f);
  }, []);

  const ler = useCallback(async () => {
    const r = await chamar<RespostaFavoritos>('/favoritos');
    setErro(r.ok ? null : r.erro);
    if (r.ok) guardar(r.dados.favoritos);
  }, [chamar, guardar]);

  const recarregar = useCallback(() => {
    // Na mesma fila das mudanças: a lista nunca chega mais velha do que o último toque.
    const vez = fila.current.then(ler);
    fila.current = vez;
    return vez;
  }, [ler]);

  useEffect(() => {
    if (!email) return;
    void (async () => {
      const copia = await lerCopia('favoritos', email);
      if (copia && !temLista.current) guardar(copia);
      await recarregar();
    })();
  }, [email, guardar, recarregar]);

  useEffect(() => {
    if (email && salvos) void gravarCopia('favoritos', email, salvos);
  }, [email, salvos]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  const mudar = useCallback(
    (m: MudancaFavorito) => {
      setAviso(null);
      setPendentes((p) => [...p, m]);
      fila.current = fila.current.then(async () => {
        const r = await chamar<RespostaOk>('/favoritos/salvar', m);
        // Sem lista ainda (a primeira leitura falhou): busca, já com esta mudança.
        if (r.ok && !temLista.current) await ler();
        else if (r.ok) setSalvos((s) => s && mudarFavoritos(s, [m]));
        setPendentes((p) => p.filter((x) => x !== m));
        if (!r.ok) setAviso(r.erro === 'inexistente' ? t('Esta sequência saiu do ar.') : t(MENSAGEM_ERRO[r.erro]));
      });
    },
    [chamar, ler],
  );

  const valor = useMemo(() => {
    const visiveis = mudarFavoritos(salvos ?? NENHUM, pendentes);
    return {
      recurso: { dados: salvos && visiveis, erro, recarregar },
      favorito: (tipo: TipoFavorito, id: string) => ehFavorito(visiveis, tipo, id),
      mudar,
      aviso,
    };
  }, [salvos, pendentes, erro, recarregar, mudar, aviso]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
