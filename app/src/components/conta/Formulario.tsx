import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useId, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconeCheck, IconeVoltar } from '@/components/Icones';
import { alvo, cor, fonte, raio, tam, traco, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

const LARGURA_FORM = 480;

function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Moldura das telas de conta: voltar, título, texto de apoio e rolagem com teclado. */
export function TelaConta({
  titulo,
  pagina = titulo,
  apoio,
  semVoltar,
  largo,
  acao,
  children,
}: {
  titulo: string;
  /** Título da aba do navegador, se for outro. */ pagina?: string;
  apoio?: string;
  semVoltar?: boolean;
  largo?: boolean;
  /** No alto, do outro lado do voltar. */ acao?: ReactNode;
  children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.tela} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Head>
        <title>{`${pagina} · Maluvya`}</title>
      </Head>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 48 }}
      >
        <View style={[styles.coluna, largo && { maxWidth: 960 }]}>
          {semVoltar ? null : (
            <View style={styles.topo}>
              <Pressable onPress={voltar} style={styles.voltar} accessibilityRole="button" accessibilityLabel={t('Voltar')}>
                <IconeVoltar />
              </Pressable>
              {acao}
            </View>
          )}
          <Text style={styles.titulo} accessibilityRole="header">
            {titulo}
          </Text>
          {apoio ? <Text style={styles.apoio}>{apoio}</Text> : null}
          <View style={styles.corpo}>{children}</View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export type CampoRef = ComponentRef<typeof TextInput>;
type CampoProps = TextInputProps & { rotulo: string; erro?: string; dica?: string; ref?: Ref<CampoRef> };

export function Campo({ rotulo, erro, dica, style, ref, ...resto }: CampoProps) {
  const idAjuda = useId();
  // Na web, `accessibilityHint` não existe: o leitor de tela acha a dica ou o erro por estes atributos.
  const ajudaWeb = Platform.OS === 'web' && { 'aria-invalid': Boolean(erro), 'aria-describedby': erro || dica ? idAjuda : undefined };
  return (
    <View style={styles.campo}>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <TextInput
        ref={ref}
        placeholderTextColor={cor.tinta2}
        accessibilityLabel={rotulo}
        accessibilityHint={erro ?? dica}
        style={[styles.input, erro ? styles.inputErro : null, style]}
        {...ajudaWeb}
        {...resto}
      />
      {erro ? (
        <Text nativeID={idAjuda} style={styles.erroCampo} accessibilityLiveRegion="polite">
          {erro}
        </Text>
      ) : dica ? (
        <Text nativeID={idAjuda} style={styles.dica}>
          {dica}
        </Text>
      ) : null}
    </View>
  );
}

/** Campo de várias linhas. */
export const CampoTexto = ({ style, ...resto }: CampoProps) => (
  <Campo multiline textAlignVertical="top" style={[{ minHeight: 120, paddingVertical: 14, lineHeight: 24 }, style]} {...resto} />
);

type CodigoProps = Omit<CampoProps, 'onChangeText'> & { onChangeText: (codigo: string) => void; numeros?: number };

/** Código que chega por e-mail (8 números) ou do aplicativo autenticador (6). */
export function CampoCodigo({ onChangeText, numeros = 8, ...resto }: CodigoProps) {
  return (
    <Campo
      onChangeText={(t) => onChangeText(t.replace(/\D/g, '').slice(0, numeros))}
      keyboardType="number-pad"
      autoComplete="one-time-code"
      textContentType="oneTimeCode"
      maxLength={numeros}
      style={{ fontSize: 26, letterSpacing: 6 }}
      {...resto}
    />
  );
}

export function Caixa({
  marcada,
  onAlternar,
  children,
  erro,
  testID,
}: {
  marcada: boolean;
  onAlternar: () => void;
  children: ReactNode;
  erro?: string;
  testID?: string;
}) {
  return (
    <View>
      <Pressable testID={testID} onPress={onAlternar} style={styles.caixaLinha} accessibilityRole="checkbox" aria-checked={marcada}>
        <View style={[styles.caixa, marcada && styles.caixaMarcada, erro && !marcada ? styles.inputErro : null]}>
          {marcada ? <IconeCheck tamanho={16} /> : null}
        </View>
        <Text style={styles.caixaTxt}>{children}</Text>
      </Pressable>
      {erro ? <Text style={[styles.erroCampo, { marginLeft: 40 }]}>{erro}</Text> : null}
    </View>
  );
}

export function Botao({
  rotulo,
  onPress,
  ocupado,
  secundario,
  testID,
}: {
  rotulo: string;
  onPress: () => void;
  ocupado?: boolean;
  secundario?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={ocupado ? undefined : onPress}
      style={({ pressed }) => [styles.botao, secundario && styles.botaoSec, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
      aria-busy={Boolean(ocupado)}
      aria-disabled={Boolean(ocupado)}
    >
      {ocupado ? (
        <ActivityIndicator color={secundario ? cor.contorno : cor.inverso} />
      ) : (
        <Text style={[styles.botaoTxt, secundario && styles.botaoSecTxt]}>{rotulo}</Text>
      )}
    </Pressable>
  );
}

export function Link({
  rotulo,
  onPress,
  alinhado,
  testID,
}: {
  rotulo: string;
  onPress: () => void;
  /** Encostado à esquerda, no meio de um texto. */ alinhado?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="link"
      style={[styles.linkArea, alinhado && { alignSelf: 'flex-start' }]}
    >
      <Text style={styles.link}>{rotulo}</Text>
    </Pressable>
  );
}

/** Aviso de erro (rosa) ou informação (pele) no topo do formulário. */
export function Aviso({ texto, tipo = 'erro' }: { texto: string; tipo?: 'erro' | 'info' }) {
  return (
    <View style={[styles.aviso, tipo === 'info' && styles.avisoInfo]} accessibilityLiveRegion="assertive" accessibilityRole="alert">
      <Text style={styles.avisoTxt}>{texto}</Text>
    </View>
  );
}

const styles = criarEstilos(() => ({
  tela: { flex: 1, backgroundColor: cor.papel },
  coluna: { width: '100%', maxWidth: LARGURA_FORM, alignSelf: 'center', paddingHorizontal: 20 },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  voltar: { width: alvo, height: alvo, marginLeft: -12, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontFamily: fonte.nome, fontSize: tam.display, lineHeight: 42, color: cor.contorno, marginTop: 8 },
  apoio: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2, marginTop: 6 },
  corpo: { marginTop: 24, gap: 18 },
  campo: { gap: 6 },
  rotulo: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
  input: {
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
    fontFamily: fonte.texto,
    fontSize: tam.corpo,
    color: cor.contorno,
  },
  inputErro: { borderColor: cor.erro },
  erroCampo: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.erro },
  dica: { fontFamily: fonte.texto, fontSize: tam.peq, color: cor.tinta2 },
  caixaLinha: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: alvo, paddingVertical: 4 },
  caixa: {
    width: 28,
    height: 28,
    marginTop: 1,
    borderRadius: 8,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caixaMarcada: { backgroundColor: cor.regata },
  caixaTxt: { flex: 1, fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.contorno },
  botao: {
    minHeight: 54,
    paddingHorizontal: 24,
    borderRadius: 999,
    backgroundColor: cor.acao,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  botaoSec: { backgroundColor: cor.folha, borderWidth: traco, borderColor: cor.borda },
  botaoTxt: { fontFamily: fonte.negrito, fontSize: tam.corpo, color: cor.inverso },
  botaoSecTxt: { color: cor.contorno },
  linkArea: { alignSelf: 'center', paddingVertical: 6 },
  link: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.acao, textDecorationLine: 'underline', textAlign: 'center' },
  aviso: { padding: 14, borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.borda, backgroundColor: cor.fundoErro },
  avisoInfo: { backgroundColor: cor.pele },
  avisoTxt: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.contorno },
}));
