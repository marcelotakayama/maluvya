import type { ItemSequencia } from '@maluvya/contrato';
import { router } from 'expo-router';
import { useState } from 'react';
import { Aviso, Botao } from '@/components/conta/Formulario';
import { useEnvio } from '@/lib/conta/useEnvio';
import { novoId } from '@/lib/novoId';
import { useSequencias } from '@/lib/sequencias/SequenciasProvider';
import { t } from '@/lib/idioma';

/** Copia a sequência de outra pessoa para as da pessoa, para mudar à vontade. */
export function SalvarCopia({ sequencia: s }: { sequencia: { nome: string; itens: ItemSequencia[]; descanso: number | null } }) {
  const { salvar } = useSequencias();
  const { erros, aviso, ocupado, enviar } = useEnvio();
  const [copia] = useState(novoId);
  const [salva, setSalva] = useState(false);
  const erro = aviso ?? Object.values(erros)[0];
  if (salva)
    return (
      <Botao
        testID="abrir-copia"
        secundario
        rotulo={t('Salva. Abrir nas minhas sequências')}
        onPress={() => router.push({ pathname: '/sequencia', params: { id: copia } })}
      />
    );
  return (
    <>
      {erro ? <Aviso texto={erro} /> : null}
      <Botao
        testID="salvar-copia"
        secundario
        rotulo={t('Salvar nas minhas sequências')}
        ocupado={ocupado}
        onPress={async () => setSalva(await enviar(() => salvar({ id: copia, nome: s.nome, itens: s.itens, descanso: s.descanso })))}
      />
    </>
  );
}
