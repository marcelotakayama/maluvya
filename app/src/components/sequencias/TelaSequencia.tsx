import { router } from 'expo-router';
import type { ReactNode } from 'react';
import type { Sequencia } from '@maluvya/contrato';
import { Botao, TelaConta } from '@/components/conta/Formulario';
import { Carregando } from '@/components/conta/Espera';
import { useSequencia, useSequencias } from '@/lib/sequencias/SequenciasProvider';
import { t } from '@/lib/idioma';

export function irParaSequencias() {
  router.dismissTo({ pathname: '/sequencias', params: { ver: undefined } });
}

/** Espera a sequência carregar e trata o link de uma que não existe (ou que é de outra conta). */
export function ComSequencia({ id, children }: { id: string | undefined; children: (s: Sequencia) => ReactNode }) {
  const { estado, recarregar } = useSequencias();
  const sequencia = useSequencia(id);
  if (sequencia) return children(sequencia);
  if (estado.status === 'carregando') return <Carregando />;
  if (estado.status === 'erro') {
    return (
      <TelaConta titulo={t('Sem conexão')} apoio={t('Não foi possível carregar a sequência. Confira a internet e tente de novo.')}>
        <Botao rotulo={t('Tentar de novo')} onPress={() => void recarregar()} />
      </TelaConta>
    );
  }
  return (
    <TelaConta titulo={t('Sequência não encontrada')} apoio={t('Ela pode ter sido excluída.')}>
      <Botao rotulo={t('Ver suas sequências')} onPress={irParaSequencias} />
    </TelaConta>
  );
}
