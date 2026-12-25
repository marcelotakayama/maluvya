import type { Pronta } from '@maluvya/contrato';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ComRecurso } from '@/components/ComRecurso';
import { Botao, TelaConta } from '@/components/conta/Formulario';
import { useProntas } from '@/lib/sequencias/ProntasProvider';
import { t } from '@/lib/idioma';

/** Espera a lista e trata o link de uma sequência que saiu do ar. */
export function ComPronta({ id, children }: { id: string | undefined; children: (s: Pronta) => ReactNode }) {
  const prontas = useProntas();
  const achada = prontas.dados?.prontas.find((s) => s.id === id);
  // Se ela sair do ar com a tela aberta (ou no meio da prática), a pessoa termina o que começou.
  const [vista, setVista] = useState(achada);
  if (achada && achada !== vista) setVista(achada);
  const s = achada ?? vista;
  if (s) return children(s);
  return (
    <TelaConta
      titulo={prontas.dados ? t('Sequência não encontrada') : t('Sequência')}
      apoio={prontas.dados ? t('Ela pode ter saído do ar.') : undefined}
    >
      <ComRecurso recurso={prontas}>
        {() => (
          <Botao
            rotulo={t('Ver as sequências prontas')}
            onPress={() => router.dismissTo({ pathname: '/sequencias', params: { ver: 'prontas' } })}
          />
        )}
      </ComRecurso>
    </TelaConta>
  );
}
