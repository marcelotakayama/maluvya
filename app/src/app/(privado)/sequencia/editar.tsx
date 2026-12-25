import type { ItemSequencia, Sequencia } from '@maluvya/contrato';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Editor } from '@/components/sequencias/Editor';
import { ComSequencia } from '@/components/sequencias/TelaSequencia';
import { poseDoSlug } from '@/lib/catalogo';
import { itemDaPose } from '@/lib/sequencias/rotulos';
import { novoId } from '@/lib/novoId';
import { useSequencias } from '@/lib/sequencias/SequenciasProvider';
import { t } from '@/lib/idioma';

/** Sem `id`: sequência nova, que pode já começar com a postura de `pose`. */
export default function EditarSequencia() {
  const { id, pose } = useLocalSearchParams<{ id?: string; pose?: string }>();
  if (!id) return <Pessoal comecarCom={pose && poseDoSlug(pose) ? [itemDaPose(pose, null)] : undefined} />;
  return <ComSequencia id={id}>{(s) => <Pessoal key={s.id} original={s} />}</ComSequencia>;
}

function Pessoal({ original, comecarCom }: { original?: Sequencia; comecarCom?: ItemSequencia[] }) {
  const { salvar } = useSequencias();
  const [id] = useState(() => original?.id ?? novoId());
  return (
    <Editor
      titulo={original ? t('Editar sequência') : t('Nova sequência')}
      original={original}
      comecarCom={comecarCom}
      rotuloSalvar={t('Salvar sequência')}
      salvar={({ nome, itens, descanso }) => salvar({ id, nome, itens, descanso })}
      aoSalvar={() => router.dismissTo({ pathname: '/sequencia', params: { id } })}
      semVolta="/sequencias"
    />
  );
}
