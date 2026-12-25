import type { Compartilhada, RespostaCompartilhada } from '@maluvya/contrato';
import type { ReactNode } from 'react';
import { ComRecurso } from '@/components/ComRecurso';
import { TelaConta } from '@/components/conta/Formulario';
import { useRecurso } from '@/lib/useRecurso';
import { t } from '@/lib/idioma';

/** A sequência que um professor mandou por link. */
export function ComCompartilhada({ codigo = '', children }: { codigo?: string; children: (s: Compartilhada) => ReactNode }) {
  const recurso = useRecurso<RespostaCompartilhada>(`/sequencias/compartilhada?codigo=${encodeURIComponent(codigo)}`);
  if (recurso.dados) return children(recurso.dados.sequencia);
  if (recurso.erro === 'inexistente' || recurso.erro === 'dados_invalidos')
    return <TelaConta titulo={t('Link sem sequência')} apoio={t('Quem enviou pode ter desligado o link. Peça um novo para a pessoa.')} />;
  return (
    <TelaConta titulo={t('Sequência')}>
      <ComRecurso recurso={recurso}>{() => null}</ComRecurso>
    </TelaConta>
  );
}
