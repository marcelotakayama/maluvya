import { router } from 'expo-router';
import Head from 'expo-router/head';
import type { ReactNode } from 'react';
import { ComDuasEtapas } from '@/components/conta/ComDuasEtapas';
import { Botao, TelaConta } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { t } from '@/lib/idioma';

/** Moldura das telas do painel. Só esconde a tela: quem barra de verdade é a API. */
export function TelaAdmin({ titulo, apoio, children }: { titulo: string; apoio?: string; children: () => ReactNode }) {
  const { estado } = useConta();
  const admin = estado.status === 'logado' && estado.perfil?.papel === 'admin';
  return (
    <TelaConta largo titulo={titulo} apoio={admin ? apoio : t('Esta página é só para quem administra o Maluvya.')}>
      <Head>
        <meta name="robots" content="noindex" />
      </Head>
      {admin ? (
        <ComDuasEtapas>{children}</ComDuasEtapas>
      ) : (
        <Botao secundario rotulo={t('Voltar para a conta')} onPress={() => router.replace('/conta')} />
      )}
    </TelaConta>
  );
}
