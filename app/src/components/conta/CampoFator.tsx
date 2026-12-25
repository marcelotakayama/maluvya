import { CampoCodigo } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { t } from '@/lib/idioma';

type Props = { value: string; onChangeText: (codigo: string) => void; erro?: string };

/** Código do aplicativo autenticador. Só aparece para quem tem as duas etapas, ou quando a API pede. */
export function CampoFator({ erro, ...resto }: Props) {
  const { estado } = useConta();
  const temFator = estado.status === 'logado' && estado.duasEtapas !== 'nenhum';
  // `value`: uma vez pedido, o campo continua na tela enquanto a pessoa corrige os outros.
  if (!temFator && !erro && !resto.value) return null;
  return (
    <CampoCodigo
      testID="codigo-fator"
      numeros={6}
      rotulo={t('Código do aplicativo autenticador')}
      dica={t('O código de 6 números que aparece agora no aplicativo.')}
      erro={erro}
      {...resto}
    />
  );
}
