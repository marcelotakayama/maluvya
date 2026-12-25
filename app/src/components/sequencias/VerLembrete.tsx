import { resumoDoLembrete } from '@maluvya/content';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Link } from '@/components/conta/Formulario';
import { lerLembrete, temLembretes, type AlvoDoLembrete, type Lembrete } from '@/lib/lembretes';
import { t } from '@/lib/idioma';

/** Atalho para o lembrete da sequência, com o que está marcado. Só no celular. */
export function VerLembrete({ alvo: { tipo, id } }: { alvo: AlvoDoLembrete }) {
  const [lembrete, setLembrete] = useState<Lembrete | null>(null);
  useFocusEffect(
    useCallback(() => {
      void lerLembrete({ tipo, id }).then(setLembrete);
    }, [tipo, id]),
  );
  if (!temLembretes) return null;
  return (
    <Link
      testID="ir-lembrete"
      rotulo={lembrete ? t('Lembrete: {quando}', { quando: resumoDoLembrete(lembrete.dias, lembrete.horario, t) }) : t('Criar um lembrete')}
      onPress={() => router.push({ pathname: '/sequencia/lembrete', params: { tipo, id } })}
    />
  );
}
