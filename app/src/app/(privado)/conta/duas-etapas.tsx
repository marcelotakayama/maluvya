import type { RespostaDuasEtapas } from '@maluvya/contrato';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { CampoFator } from '@/components/conta/CampoFator';
import { Aviso, Botao, Campo, CampoCodigo, Link, TelaConta } from '@/components/conta/Formulario';
import { PedirOutroCodigo } from '@/components/conta/PedirOutroCodigo';
import { useConta } from '@/lib/conta/ContaProvider';
import { useEnvio } from '@/lib/conta/useEnvio';
import { cor, fonte, raio, tam, traco, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

/** Liga e desliga a verificação em duas etapas. */
export default function DuasEtapas() {
  const { estado } = useConta();
  const [novo, setNovo] = useState<RespostaDuasEtapas | null>(null);
  const [recemAtivada, setRecemAtivada] = useState(false);
  if (estado.status !== 'logado') return null;
  const ativada = estado.duasEtapas !== 'nenhum';
  return (
    <>
      <Head>
        <meta name="robots" content="noindex" />
      </Head>
      {recemAtivada ? (
        <TelaConta
          titulo={t('Duas etapas ativadas')}
          apoio={t(
            'Ao entrar de novo, a área de administração vai pedir o código do aplicativo. Se perder o celular, será preciso falar com quem cuida do servidor do Maluvya.',
          )}
        >
          <Botao testID="duas-etapas-pronto" rotulo={t('Concluir')} onPress={() => router.dismissTo('/conta')} />
        </TelaConta>
      ) : novo ? (
        <Cadastrar fator={novo} aoAtivar={() => setRecemAtivada(true)} recomecar={() => setNovo(null)} />
      ) : ativada ? (
        <Desativar />
      ) : (
        <Comecar aoCriar={setNovo} />
      )}
    </>
  );
}

function Senha({
  value,
  onChangeText,
  erro,
  enviar,
}: {
  value: string;
  onChangeText: (s: string) => void;
  erro?: string;
  enviar?: () => void;
}) {
  return (
    <Campo
      testID="senha"
      rotulo={t('Senha')}
      value={value}
      onChangeText={onChangeText}
      erro={erro}
      secureTextEntry
      autoCapitalize="none"
      autoComplete="current-password"
      textContentType="password"
      returnKeyType="go"
      onSubmitEditing={enviar}
    />
  );
}

function Comecar({ aoCriar }: { aoCriar: (f: RespostaDuasEtapas) => void }) {
  const { estado, pedirCodigoDuasEtapas, iniciarDuasEtapas } = useConta();
  const [senha, setSenha] = useState('');
  const [codigoEmail, setCodigoEmail] = useState('');
  const [enviado, setEnviado] = useState(false);
  const { erros, aviso, ocupado, enviar } = useEnvio();
  const pedir = async () => {
    if (await enviar(() => pedirCodigoDuasEtapas({ senha }))) setEnviado(true);
  };
  const comecar = () =>
    void enviar(async () => {
      const r = await iniciarDuasEtapas({ senha, codigoEmail });
      if (r.ok) aoCriar(r.dados);
      return r;
    });
  if (enviado) {
    return (
      <TelaConta
        titulo={t('Confirme que é você')}
        apoio={t('Digite o código de 8 números enviado para {email}. Ele vale por 15 minutos.', {
          email: estado.status === 'logado' ? estado.email : t('seu e-mail'),
        })}
      >
        {aviso ? <Aviso texto={aviso} /> : null}
        {erros.senha ? <Aviso texto={erros.senha} /> : null}
        <CampoCodigo
          testID="codigo-email"
          rotulo={t('Código')}
          value={codigoEmail}
          onChangeText={setCodigoEmail}
          erro={erros.codigoEmail}
          returnKeyType="go"
          onSubmitEditing={comecar}
        />
        <Botao testID="confirmar-email" rotulo={t('Continuar')} onPress={comecar} ocupado={ocupado} />
        <PedirOutroCodigo pedir={() => pedirCodigoDuasEtapas({ senha })} />
      </TelaConta>
    );
  }
  return (
    <TelaConta
      titulo={t('Verificação em duas etapas')}
      apoio={t(
        'Além da senha, você vai usar um código que muda a cada 30 segundos, num aplicativo autenticador (Google Authenticator, Microsoft Authenticator, Authy ou outro).',
      )}
    >
      {aviso ? <Aviso texto={aviso} /> : null}
      <Senha value={senha} onChangeText={setSenha} erro={erros.senha} enviar={pedir} />
      <Botao testID="iniciar-duas-etapas" rotulo={t('Começar')} onPress={pedir} ocupado={ocupado} />
    </TelaConta>
  );
}

function Cadastrar({ fator, aoAtivar, recomecar }: { fator: RespostaDuasEtapas; aoAtivar: () => void; recomecar: () => void }) {
  const { confirmarDuasEtapas } = useConta();
  const [codigo, setCodigo] = useState('');
  const [semApp, setSemApp] = useState(false);
  const { erros, aviso, ocupado, enviar } = useEnvio();
  const confirmar = async () => {
    if (await enviar(() => confirmarDuasEtapas({ codigo, fatorId: fator.fatorId }))) aoAtivar();
  };
  return (
    <TelaConta
      titulo={t('Cadastre no aplicativo')}
      apoio={
        Platform.OS === 'web'
          ? t('Leia o código com o aplicativo autenticador do celular e digite abaixo os 6 números que ele mostrar.')
          : t('Abra o aplicativo autenticador e digite abaixo os 6 números que ele mostrar.')
      }
    >
      {aviso ? <Aviso texto={aviso} /> : null}
      {Platform.OS === 'web' ? (
        <View style={styles.qr}>
          <Image
            source={{ uri: `data:image/svg+xml;utf8,${encodeURIComponent(fator.qr)}` }}
            style={styles.imagem}
            accessibilityLabel={t('Código QR para o aplicativo autenticador')}
          />
        </View>
      ) : (
        <Botao
          testID="abrir-autenticador"
          secundario
          rotulo={t('Abrir o aplicativo autenticador')}
          onPress={() => Linking.openURL(fator.uri).catch(() => setSemApp(true))}
        />
      )}
      {semApp ? <Aviso tipo="info" texto={t('Nenhum aplicativo autenticador respondeu. Instale um, ou cadastre a chave abaixo.')} /> : null}
      <View style={styles.chave}>
        <Text style={styles.rotulo}>{t('Ou digite esta chave no aplicativo')}</Text>
        <Text selectable testID="chave-fator" style={styles.valor}>
          {fator.segredo.replace(/(.{4})(?=.)/g, '$1 ')}
        </Text>
      </View>
      <CampoCodigo
        testID="codigo-fator"
        numeros={6}
        rotulo={t('Código do aplicativo')}
        value={codigo}
        onChangeText={setCodigo}
        erro={erros.codigo}
        returnKeyType="go"
        onSubmitEditing={confirmar}
      />
      <Botao testID="confirmar-fator" rotulo={t('Ativar')} onPress={confirmar} ocupado={ocupado} />
      <Link rotulo={t('Começar de novo')} onPress={recomecar} />
    </TelaConta>
  );
}

function Desativar() {
  const { estado, desativarDuasEtapas } = useConta();
  const admin = estado.status === 'logado' && estado.perfil?.papel === 'admin';
  const [senha, setSenha] = useState('');
  const [codigoFator, setCodigoFator] = useState('');
  const { erros, aviso, ocupado, enviar } = useEnvio();
  const desativar = async () => {
    if (await enviar(() => desativarDuasEtapas({ senha, codigoFator }))) router.dismissTo('/conta');
  };
  return (
    <TelaConta
      titulo={t('Duas etapas ativadas')}
      apoio={t('Vai trocar de celular? Desative aqui e ative de novo no aparelho novo.{admin}', {
        admin: admin ? t(' Enquanto estiver desativada, a área de administração fica fechada.') : '',
      })}
    >
      {aviso ? <Aviso texto={aviso} /> : null}
      <Senha value={senha} onChangeText={setSenha} erro={erros.senha} />
      <CampoFator value={codigoFator} onChangeText={setCodigoFator} erro={erros.codigoFator} />
      <Botao testID="desativar-duas-etapas" secundario rotulo={t('Desativar')} onPress={desativar} ocupado={ocupado} />
    </TelaConta>
  );
}

const styles = criarEstilos(() => ({
  qr: {
    alignSelf: 'center',
    padding: 12,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
  },
  imagem: { width: 200, height: 200 },
  chave: { gap: 4 },
  rotulo: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
  valor: { fontFamily: fonte.semi, fontSize: tam.corpo, letterSpacing: 1, color: cor.contorno },
}));
