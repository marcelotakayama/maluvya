import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Aviso, Botao, Link, TelaConta } from '@/components/conta/Formulario';
import { entregarArquivo } from '@/lib/arquivo';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO, ROTULO_PAPEL } from '@/lib/conta/mensagens';
import { useNovidades } from '@/lib/NovidadesProvider';
import { cor, fonte, raio, tam, traco } from '@/theme/tokens';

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
          <View style={styles.cartao}>
            <Text style={styles.rotulo}>E-mail</Text>
            <Text style={styles.valor} testID="conta-email">
              {estado.email}
            </Text>
            {estado.perfil?.papel ? (
              <>
                <Text style={[styles.rotulo, styles.separado]}>Tipo de conta</Text>
                <Text style={styles.valor} testID="conta-papel">
                  {ROTULO_PAPEL[estado.perfil.papel]}
                </Text>
              </>
            ) : null}
          </View>
          <Botao
            testID="ir-suporte"
            rotulo={
              respostas ? `Ajuda e suporte · ${respostas === 1 ? '1 resposta nova' : `${respostas} respostas novas`}` : 'Ajuda e suporte'
            }
            onPress={() => router.push('/suporte')}
          />
          {estado.perfil?.papel === 'admin' ? (
            <Botao
              testID="ir-painel"
              rotulo={painel ? `Painel de administração · ${painel} para ver` : 'Painel de administração'}
              onPress={() => router.push('/admin')}
            />
          ) : null}
          <Botao testID="ir-nome" secundario rotulo="Mudar o nome" onPress={() => router.push('/conta/nome')} />
          <Botao testID="ir-email" secundario rotulo="Trocar o e-mail" onPress={() => router.push('/conta/email')} />
          <Botao testID="ir-senha" secundario rotulo="Trocar a senha" onPress={() => router.push('/conta/senha')} />
          {estado.perfil?.papel === 'admin' || estado.duasEtapas !== 'nenhum' ? (
            <Botao
              testID="ir-duas-etapas"
              secundario
              rotulo={estado.duasEtapas === 'nenhum' ? 'Ativar a verificação em duas etapas' : 'Verificação em duas etapas'}
              onPress={() => router.push('/conta/duas-etapas')}
            />
          ) : null}
          <Botao testID="baixar-dados" secundario rotulo="Baixar meus dados" ocupado={baixando} onPress={baixar} />
          {erro ? <Aviso texto={erro} tipo="erro" /> : null}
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
          <Link rotulo="Termos de Uso" onPress={() => router.push('/termos')} />
          <Link rotulo="Política de Privacidade" onPress={() => router.push('/privacidade')} />
          <Link testID="ir-excluir" rotulo="Excluir minha conta" onPress={() => router.push('/conta/excluir')} />
        </TelaConta>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  cartao: { padding: 16, borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.contorno, backgroundColor: cor.branco, gap: 4 },
  rotulo: { fontFamily: fonte.semi, fontSize: tam.mini, color: cor.tinta2 },
  valor: { fontFamily: fonte.texto, fontSize: tam.corpo, color: cor.contorno },
  separado: { marginTop: 8 },
});
