import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

/**
 * Largura da janela segura para a web estática: no primeiro render (o da
 * hidratação) devolve 0, igual ao HTML gerado em Node; depois de montar,
 * a largura real. Se o cliente renderizasse direto com a largura real, o
 * React manteria os estilos do servidor (ele não corrige divergência de
 * atributos na hidratação). No nativo não há SSR: largura real desde o início.
 */
export function useLargura(): number {
  const { width } = useWindowDimensions();
  const [montado, setMontado] = useState(Platform.OS !== 'web');
  useEffect(() => setMontado(true), []);
  return montado ? width : 0;
}
