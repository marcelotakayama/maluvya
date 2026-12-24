import type { Sequencia } from '@maluvya/contrato';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Editor } from '@/components/sequencias/Editor';
import { ComSequencia } from '@/components/sequencias/TelaSequencia';
import { novoId } from '@/lib/novoId';
import { useSequencias } from '@/lib/sequencias/SequenciasProvider';

/** Sem `id`: sequência nova. */
export default function EditarSequencia() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!id) return <Pessoal />;
  return <ComSequencia id={id}>{(s) => <Pessoal key={s.id} original={s} />}</ComSequencia>;
}

function Pessoal({ original }: { original?: Sequencia }) {
  const { salvar } = useSequencias();
  const [id] = useState(() => original?.id ?? novoId());
  return (
    <Editor
      titulo={original ? 'Editar sequência' : 'Nova sequência'}
      original={original}
      rotuloSalvar="Salvar sequência"
      salvar={({ nome, itens, descanso }) => salvar({ id, nome, itens, descanso })}
      aoSalvar={() => router.dismissTo({ pathname: '/sequencia', params: { id } })}
      semVolta="/sequencias"
    />
  );
}
