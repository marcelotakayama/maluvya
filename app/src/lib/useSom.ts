import { useState } from 'react';
import { gravarEscolha, lerEscolha } from '@/lib/aparelho';

/** Sons da prática, ligados até a pessoa desligar. Vale para o aparelho. */
export function useSom(): [ligado: boolean, alternar: () => void] {
  const [ligado, setLigado] = useState(() => lerEscolha('som') !== 'nao');
  return [
    ligado,
    () => {
      gravarEscolha('som', ligado ? 'nao' : 'sim');
      setLigado(!ligado);
    },
  ];
}
