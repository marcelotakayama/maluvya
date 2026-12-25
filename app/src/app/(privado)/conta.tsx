import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { EscolherTema } from '@/components/conta/EscolherTema';
import { Aviso, Botao, TelaConta } from '@/components/conta/Formulario';
import { Grupo, LinhaDeAjuste } from '@/components/conta/Grupo';
import { entregarArquivo } from '@/lib/arquivo';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO, ROTULO_PAPEL } from '@/lib/conta/mensagens';
import { useNovidades } from '@/lib/NovidadesProvider';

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
        setErro('Não foi possível salvar o arquivo. Tente de novo.');
      }
    } else setErro(`Não foi possível baixar os dados. ${MENSAGEM_ERRO[r.erro]}`);
    setBaixando(false);
  }

  return (
    <>
      <Head>
        <meta name="robots" content="noindex" />
      </Head>

      {estado.status === 'logado' ? (
        <TelaConta pagina="Conta" titulo={`Olá, ${estado.perfil?.nome ?? 'você'}`}>
          {erro ? <Aviso texto={erro} tipo="erro" /> : null}
          {estado.perfil?.papel === 'admin' ? (
            <Botao
              testID="ir-painel"
              rotulo={painel ? `Painel de administração · ${painel} para ver` : 'Painel de administração'}
              onPress={() => router.push('/admin')}
            />
          ) : null}

          <Grupo titulo="Perfil">
            <LinhaDeAjuste testID="ir-nome" rotulo="Nome" valor={estado.perfil?.nome} onPress={() => router.push('/conta/nome')} />
            <LinhaDeAjuste
              testID="ir-email"
              testIDValor="conta-email"
              rotulo="E-mail"
              valor={estado.email}
              onPress={() => router.push('/conta/email')}
            />
            <LinhaDeAjuste
              testID="ir-perfil"
              testIDValor="conta-papel"
              rotulo="Perfil público"
              valor={estado.perfil ? `Seu papel: ${ROTULO_PAPEL[estado.perfil.papel]}` : undefined}
              onPress={() => router.push('/conta/perfil')}
            />
          </Grupo>

          <Grupo titulo="Segurança">
            <LinhaDeAjuste testID="ir-senha" rotulo="Trocar a senha" onPress={() => router.push('/conta/senha')} />
            {estado.perfil?.papel === 'admin' || estado.duasEtapas !== 'nenhum' ? (
              <LinhaDeAjuste
                testID="ir-duas-etapas"
                rotulo="Verificação em duas etapas"
                valor={estado.duasEtapas === 'nenhum' ? 'Desligada' : 'Ligada'}
                onPress={() => router.push('/conta/duas-etapas')}
              />
            ) : null}
          </Grupo>

          <Grupo titulo="Preferências">
            <LinhaDeAjuste testID="ir-preferencias" rotulo="O que você procura" onPress={() => router.push('/conta/preferencias')} />
            <LinhaDeAjuste
              testID="ir-praticas"
              rotulo="Histórico de práticas"
              valor={estado.perfil?.preferencias.historico === false ? 'Desligado' : 'Só você vê'}
              onPress={() => router.push('/historico')}
            />
            <EscolherTema />
          </Grupo>

          <Grupo titulo="Ajuda">
            <LinhaDeAjuste
              testID="ir-suporte"
              rotulo="Ajuda e suporte"
              valor={respostas ? (respostas === 1 ? '1 resposta nova' : `${respostas} respostas novas`) : undefined}
              destaque
              onPress={() => router.push('/suporte')}
            />
            <LinhaDeAjuste rotulo="Termos de Uso" onPress={() => router.push('/termos')} />
          </Grupo>

          <Grupo titulo="Privacidade">
            <LinhaDeAjuste rotulo="Política de Privacidade" onPress={() => router.push('/privacidade')} />
            <LinhaDeAjuste testID="baixar-dados" rotulo="Baixar meus dados" ocupado={baixando} onPress={baixar} />
            <LinhaDeAjuste testID="ir-excluir" rotulo="Excluir minha conta" onPress={() => router.push('/conta/excluir')} />
          </Grupo>

          <Botao
            testID="sair"
            secundario
            rotulo="Sair da conta"
            ocupado={saindo}
            onPress={async () => {
              setSaindo(true);
              setErro(null);
              const r = await sair();
              setSaindo(false);
              if (!r.ok) setErro(`Não foi possível sair da conta. ${MENSAGEM_ERRO[r.erro]}`);
            }}
          />
        </TelaConta>
      ) : null}
    </>
  );
}
