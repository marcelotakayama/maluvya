import { useState } from 'react';
import { MENSAGEM_ERRO } from './mensagens';
import type { Resultado } from './tipos';
import { t } from '@/lib/idioma';

/** Estado comum dos formulários da conta: ocupado, mensagem de cada campo e aviso geral, vindos da API. */
export function useEnvio() {
  const [erros, setErros] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function enviar(acao: () => Promise<Resultado>): Promise<boolean> {
    setAviso(null);
    setErros({});
    setOcupado(true);
    const r = await acao();
    setOcupado(false);
    if (r.ok) return true;
    if (r.campos && Object.keys(r.campos).length) setErros(r.campos);
    else setAviso(t(MENSAGEM_ERRO[r.erro]));
    return false;
  }

  /** Tira a mensagem de um campo que a pessoa acabou de mudar. */
  const limparErro = (campo: string) => setErros(({ [campo]: _, ...resto }) => resto);

  return { erros, aviso, ocupado, enviar, limparErro };
}
