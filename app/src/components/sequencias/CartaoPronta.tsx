import type { Pronta } from '@maluvya/contrato';
import { router } from 'expo-router';
import { CartaoSequencia } from '@/components/sequencias/CartaoSequencia';

/** Sequência pronta numa lista, com o autor e o coração. */
export function CartaoPronta({ pronta: s }: { pronta: Pronta }) {
  return (
    <CartaoSequencia
      testID="cartao-pronta"
      sequencia={s}
      favorito={s.id}
      detalhe={`Por ${s.autor ?? 'Maluvya'}`}
      abrir={() => router.push({ pathname: '/pronta', params: { id: s.id } })}
      iniciar={() => router.push({ pathname: '/sequencia/praticar', params: { pronta: s.id } })}
    />
  );
}
