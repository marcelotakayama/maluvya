import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Aviso, Botao, TelaConta } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO, ROTULO_PAPEL } from '@/lib/conta/mensagens';
import { cor, fonte, raio, tam, traco } from '@/theme/tokens';

export default function MinhaConta() {
  const { estado, sair } = useConta();
  const [saindo, setSaindo] = useState(false);
  const [erroSair, setErroSair] = useState<string | null>(null);

  return (
    <>
      <Head>
        <title>Conta · Maluvya</title>
        <meta name="robots" content="noindex" />
      </Head>

      {estado.status === 'logado' ? (
        <TelaConta titulo={`Olá, ${estado.perfil?.nome ?? 'você'}`}>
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
          <Text style={styles.texto}>
            Em breve sua conta vai guardar posturas favoritas e o histórico das práticas. A biblioteca continua aberta
            para todo mundo, com ou sem conta.
          </Text>
          {estado.perfil?.papel === 'admin' ? (
            <Botao testID="ir-painel" rotulo="Abrir o painel de administração" onPress={() => router.push('/admin')} />
          ) : null}
          {erroSair ? <Aviso texto={erroSair} tipo="erro" /> : null}
          <Botao
            testID="sair"
            secundario
            rotulo={erroSair ? 'Tentar sair de novo' : 'Sair da conta'}
            ocupado={saindo}
            onPress={async () => {
              setSaindo(true);
              setErroSair(null);
              const r = await sair();
              setSaindo(false);
              if (!r.ok) setErroSair(`Não foi possível sair da conta. ${MENSAGEM_ERRO[r.erro]}`);
            }}
          />
        </TelaConta>
      ) : estado.status === 'anonimo' ? (
        <TelaConta
          titulo="Sua conta"
          apoio="A conta é opcional. Todas as posturas continuam livres, sem login e sem internet."
        >
          <Botao testID="ir-cadastro" rotulo="Criar conta" onPress={() => router.push('/conta/cadastro')} />
          <Botao testID="ir-entrar" secundario rotulo="Já tenho conta" onPress={() => router.push('/conta/entrar')} />
        </TelaConta>
      ) : estado.status === 'indisponivel' ? (
        <TelaConta titulo="Sua conta" apoio="As contas ainda não estão disponíveis nesta versão. A biblioteca funciona normalmente." />
      ) : (
        <TelaConta titulo="Sua conta">
          <ActivityIndicator color={cor.contorno} accessibilityLabel="Carregando" />
        </TelaConta>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  cartao: { padding: 16, borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.contorno, backgroundColor: cor.branco, gap: 4 },
  rotulo: { fontFamily: fonte.semi, fontSize: tam.mini, color: cor.tinta2 },
  valor: { fontFamily: fonte.texto, fontSize: tam.corpo, color: cor.contorno },
  separado: { marginTop: 8 },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2 },
});
