import {
  alternar as alternarValor,
  contarOpcoes,
  filtrar,
  filtrosDosParams,
  filtrosVazios,
  interpretarBusca,
  juntar,
  paramsDosFiltros,
  totalDeFiltros,
  type Faceta,
  type Filtros,
  type ParamsDeFiltro,
  type Reconhecido,
} from '@maluvya/content';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { catalogo } from '@/lib/catalogo';

/**
 * Estado da lista. Filtros fixados e o texto vivem nos search params da rota,
 * então a URL da web é compartilhável ("/?dificuldade=iniciante&regiao=quadril")
 * e o voltar do Android preserva a busca.
 *
 * O texto digitado é interpretado ao vivo: termos reconhecidos ("fáceis",
 * "quadril") já filtram e aparecem como sugestões; ao confirmar, viram filtros.
 */
export function useBusca() {
  const params = useLocalSearchParams() as ParamsDeFiltro;
  const { filtros, q: qDaUrl } = useMemo(() => filtrosDosParams(params), [params]);

  // Texto local para o campo responder a cada tecla sem esperar a navegação.
  const [q, setQ] = useState(qDaUrl);
  useEffect(() => setQ(qDaUrl), [qDaUrl]);

  const interpretada = useMemo(() => interpretarBusca(q), [q]);

  const { efetivos, resto, resultados, sugestoes } = useMemo(() => {
    const efetivos = juntar(filtros, interpretada.filtros);
    const viaInterpretacao = filtrar(catalogo.poses, efetivos, interpretada.resto);
    // Se a leitura "inteligente" zerou mas o texto puro acha algo (ex.: um nome
    // de pose que contém "deitado"), vale o texto puro.
    if (viaInterpretacao.length === 0 && q.trim()) {
      const viaTexto = filtrar(catalogo.poses, filtros, q);
      if (viaTexto.length > 0) return { efetivos: filtros, resto: q, resultados: viaTexto, sugestoes: [] };
    }
    const sugestoes = interpretada.reconhecidos.filter(
      (t, i, xs) =>
        !(filtros[t.faceta] as string[]).includes(t.valor) &&
        xs.findIndex((o) => o.faceta === t.faceta && o.valor === t.valor) === i,
    );
    return { efetivos, resto: interpretada.resto, resultados: viaInterpretacao, sugestoes };
  }, [filtros, interpretada, q]);

  const aplicar = useCallback((f: Filtros, texto: string) => router.setParams(paramsDosFiltros(f, texto)), []);

  const mudarTexto = useCallback(
    (texto: string) => {
      setQ(texto);
      router.setParams({ q: texto.trim() ? texto : undefined });
    },
    [],
  );

  const alternar = useCallback(
    (faceta: Faceta, valor: string) => aplicar(alternarValor(filtros, faceta, valor as never), q),
    [aplicar, filtros, q],
  );

  /** Fixa um termo entendido como filtro e tira o trecho do texto. */
  const fixar = useCallback(
    (termo: Reconhecido) => {
      const novo = filtrosVazios();
      (novo[termo.faceta] as string[]) = [termo.valor];
      const outrosTrechos = interpretada.reconhecidos.filter((t) => t.trecho !== termo.trecho).map((t) => t.trecho);
      const texto = [...new Set(outrosTrechos), interpretada.resto].filter(Boolean).join(' ');
      setQ(texto);
      aplicar(juntar(filtros, novo), texto);
    },
    [aplicar, filtros, interpretada],
  );

  /** Enter no campo: tudo que foi entendido vira filtro; sobra só o texto livre. */
  const fixarTudo = useCallback(() => {
    if (interpretada.reconhecidos.length === 0) return;
    setQ(interpretada.resto);
    aplicar(juntar(filtros, interpretada.filtros), interpretada.resto);
  }, [aplicar, filtros, interpretada]);

  const limpar = useCallback(() => {
    setQ('');
    aplicar(filtrosVazios(), '');
  }, [aplicar]);

  const contagem = useCallback(
    (faceta: Faceta) => contarOpcoes(catalogo.poses, efetivos, faceta, resto),
    [efetivos, resto],
  );

  return {
    q,
    filtros,
    resultados,
    sugestoes,
    temAlgo: totalDeFiltros(filtros) > 0 || q.trim().length > 0,
    mudarTexto,
    alternar,
    fixar,
    fixarTudo,
    limpar,
    contagem,
  };
}
