import { useSyncExternalStore } from 'react';
import { useWindowDimensions } from 'react-native';

const nenhumaAssinatura = () => () => {};

/**
 * Largura da janela segura para a web estática: no primeiro render (o da
 * hidratação) devolve 0, igual ao HTML gerado em Node; depois de hidratar,
 * a largura real. Se o cliente renderizasse direto com a largura real, o
 * React manteria os estilos do servidor (ele não corrige divergência de
 * atributos na hidratação). `useSyncExternalStore` usa o snapshot do servidor
 * só na hidratação; no nativo não há SSR, então a largura é real desde o início.
 */
export function useLargura(): number {
  const { width } = useWindowDimensions();
  const hidratado = useSyncExternalStore(
    nenhumaAssinatura,
    () => true,
    () => false,
  );
  return hidratado ? width : 0;
}
