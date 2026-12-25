import type { PedidoPreferencias } from '@maluvya/contrato';
import { Aviso, TelaConta } from '@/components/conta/Formulario';
import { MetaDaSemana } from '@/components/inicio/MetaDaSemana';
import { PERGUNTAS, Responder } from '@/components/inicio/Perguntas';
import { useConta } from '@/lib/conta/ContaProvider';
import { useEnvio } from '@/lib/conta/useEnvio';
import { usePreferencias } from '@/lib/conta/usePreferencias';
import { useState } from 'react';
import { t } from '@/lib/idioma';

/** As perguntas do primeiro acesso, para mudar quando quiser. Cada toque já vale. */
export default function PreferenciasDaConta() {
  const salvas = usePreferencias();
  const { mudarPreferencias } = useConta();
  const { aviso, enviar } = useEnvio();
  const [respostas, setRespostas] = useState(salvas);
  async function mudar(p: PedidoPreferencias) {
    const antes = respostas;
    setRespostas({ ...respostas, ...p });
    if (!(await enviar(() => mudarPreferencias({ ...p, perguntas: true })))) setRespostas(antes);
  }
  return (
    <TelaConta
      titulo={t('O que você procura e sua meta')}
      apoio={t('Suas respostas ajustam o que aparece primeiro no início. Tudo é opcional.')}
    >
      {aviso ? <Aviso texto={aviso} /> : null}
      {PERGUNTAS.map((p) => (
        <Responder key={p} pergunta={p} respostas={respostas} onMudar={(x) => void mudar(x)} />
      ))}
      <MetaDaSemana meta={respostas.meta ?? null} onMudar={(meta) => void mudar({ meta })} />
    </TelaConta>
  );
}
