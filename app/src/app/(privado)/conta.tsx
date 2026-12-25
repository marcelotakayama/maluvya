import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { View } from 'react-native';
import { EscolherIdioma } from '@/components/conta/EscolherIdioma';
import { EscolherTema } from '@/components/conta/EscolherTema';
import { Aviso, Botao, TelaConta } from '@/components/conta/Formulario';
import { Grupo, LinhaDeAjuste } from '@/components/conta/Grupo';
import { LinksDasRedes } from '@/components/SigaOMaluvya';
import { entregarArquivo } from '@/lib/arquivo';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO, ROTULO_PAPEL } from '@/lib/conta/mensagens';
import { useNovidades } from '@/lib/NovidadesProvider';
import { t } from '@/lib/idioma';

export default function MinhaConta() {
  const { estado, sair, exportarDados } = useConta();
  const { respostas, painel } = useNovidades();
  const [baixando, setBaixando] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function baixar() {
    setErro(null);
    setBaixando(true);
    const r = await exportarDados();
    if (r.ok) {
      try {
        await entregarArquivo('maluvya-meus-dados.json', JSON.stringify(r.dados, null, 2));
      } catch {
        setErro(t('Não foi possível salvar o arquivo. Tente de novo.'));
      }
    } else setErro(t('Não foi possível baixar os dados. {erro}', { erro: t(MENSAGEM_ERRO[r.erro]) }));
    setBaixando(false);
  }

  return (
    <>
      <Head>
        <meta name="robots" content="noindex" />
      </Head>

      {estado.status === 'logado' ? (
        <TelaConta pagina={t('Conta')} titulo={t('Olá, {nome}', { nome: estado.perfil?.nome ?? t('você') })}>
          {erro ? <Aviso texto={erro} tipo="erro" /> : null}
          {estado.perfil?.papel === 'admin' ? (
            <Botao
              testID="ir-painel"
              rotulo={painel ? t('Painel de administração · {painel} para ver', { painel }) : t('Painel de administração')}
              onPress={() => router.push('/admin')}
            />
          ) : null}

          <Grupo titulo={t('Perfil')}>
            <LinhaDeAjuste testID="ir-nome" rotulo={t('Nome')} valor={estado.perfil?.nome} onPress={() => router.push('/conta/nome')} />
            <LinhaDeAjuste
              testID="ir-email"
              testIDValor="conta-email"
              rotulo={t('E-mail')}
              valor={estado.email}
              onPress={() => router.push('/conta/email')}
            />
            <LinhaDeAjuste
              testID="ir-perfil"
              testIDValor="conta-papel"
              rotulo={t('Perfil público')}
              valor={estado.perfil ? t('Seu papel: {papel}', { papel: t(ROTULO_PAPEL[estado.perfil.papel]) }) : undefined}
              onPress={() => router.push('/conta/perfil')}
            />
          </Grupo>

          <Grupo titulo={t('Segurança')}>
            <LinhaDeAjuste testID="ir-senha" rotulo={t('Trocar a senha')} onPress={() => router.push('/conta/senha')} />
            {estado.perfil?.papel === 'admin' || estado.duasEtapas !== 'nenhum' ? (
              <LinhaDeAjuste
                testID="ir-duas-etapas"
                rotulo={t('Verificação em duas etapas')}
                valor={estado.duasEtapas === 'nenhum' ? t('Desligada') : t('Ligada')}
                onPress={() => router.push('/conta/duas-etapas')}
              />
            ) : null}
          </Grupo>

          <Grupo titulo={t('Preferências')}>
            <LinhaDeAjuste
              testID="ir-preferencias"
              rotulo={t('O que você procura e sua meta')}
              onPress={() => router.push('/conta/preferencias')}
            />
            <LinhaDeAjuste
              testID="ir-praticas"
              rotulo={t('Histórico de práticas')}
              valor={estado.perfil?.preferencias.historico === false ? t('Desligado') : t('Só você vê')}
              onPress={() => router.push('/historico')}
            />
            <EscolherTema />
            <EscolherIdioma />
          </Grupo>

          <Grupo titulo={t('Ajuda')}>
            <LinhaDeAjuste
              testID="ir-suporte"
              rotulo={t('Ajuda e suporte')}
              valor={respostas ? (respostas === 1 ? t('1 resposta nova') : t('{respostas} respostas novas', { respostas })) : undefined}
              destaque
              onPress={() => router.push('/suporte')}
            />
            <LinhaDeAjuste rotulo={t('Termos de Uso')} onPress={() => router.push('/termos')} />
          </Grupo>

          <Grupo titulo={t('Siga o Maluvya')}>
            <View style={{ padding: 16 }}>
              <LinksDasRedes />
            </View>
          </Grupo>

          <Grupo titulo={t('Privacidade')}>
            <LinhaDeAjuste rotulo={t('Política de Privacidade')} onPress={() => router.push('/privacidade')} />
            <LinhaDeAjuste testID="baixar-dados" rotulo={t('Baixar meus dados')} ocupado={baixando} onPress={baixar} />
            <LinhaDeAjuste testID="ir-excluir" rotulo={t('Excluir minha conta')} onPress={() => router.push('/conta/excluir')} />
          </Grupo>

          <Botao
            testID="sair"
            secundario
            rotulo={t('Sair da conta')}
            ocupado={saindo}
            onPress={async () => {
              setSaindo(true);
              setErro(null);
              const r = await sair();
              setSaindo(false);
              if (!r.ok) setErro(t('Não foi possível sair da conta. {erro}', { erro: t(MENSAGEM_ERRO[r.erro]) }));
            }}
          />
        </TelaConta>
      ) : null}
    </>
  );
}
