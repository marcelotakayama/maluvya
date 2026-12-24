import type { Papel, RespostaResumo, UsuarioAdmin } from '@maluvya/contrato';
import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip } from '@/components/Chip';
import { ComDuasEtapas } from '@/components/conta/ComDuasEtapas';
import { Aviso, Botao } from '@/components/conta/Formulario';
import { IconeVoltar } from '@/components/Icones';
import { Selo } from '@/components/Selo';
import { catalogo } from '@/lib/catalogo';
import { buscarUsuarios, carregarResumo, mudarPapel } from '@/lib/conta/admin';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO, ROTULO_PAPEL } from '@/lib/conta/mensagens';
import type { CodigoErro } from '@/lib/conta/tipos';
import { useNovidades } from '@/lib/NovidadesProvider';
import { alvo, cor, fonte, raio, sombra, tam, traco } from '@/theme/tokens';

const PAPEIS: Papel[] = ['aluno', 'professor', 'admin'];
const LARGURA = 960;

/** Ainda não existem; aparecem para dar a visão do que vem. */
const EM_BREVE: { titulo: string; texto: string }[] = [
  { titulo: 'Biblioteca de posturas', texto: 'Editar e retirar posturas pelo app. Hoje elas são publicadas pelo Obsidian.' },
  { titulo: 'Sugestões de ajuste', texto: 'Revisar o que os professores sugerirem mudar nas posturas.' },
];

function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace('/conta');
}

const dataCurta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

export default function PainelAdmin() {
  const { estado } = useConta();
  const insets = useSafeAreaInsets();
  const ehAdmin = estado.status === 'logado' && estado.perfil?.papel === 'admin';

  return (
    <>
      <Head>
        <title>Painel · Maluvya</title>
        <meta name="robots" content="noindex" />
      </Head>
      <ScrollView style={styles.tela} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 48 }}>
        <View style={styles.coluna}>
          <Pressable onPress={voltar} style={styles.voltar} accessibilityRole="button" accessibilityLabel="Voltar">
            <IconeVoltar />
          </Pressable>
          <Text style={styles.titulo} accessibilityRole="header">
            Painel
          </Text>
          {estado.status === 'carregando' ? (
            <ActivityIndicator color={cor.contorno} accessibilityLabel="Carregando" style={{ marginTop: 32 }} />
          ) : ehAdmin ? (
            <View style={styles.bloco}>
              <ComDuasEtapas>{() => <Conteudo meuEmail={estado.email} />}</ComDuasEtapas>
            </View>
          ) : (
            <View style={styles.bloco}>
              <Text style={styles.apoio}>Esta página é só para quem administra o Maluvya.</Text>
              <Botao secundario rotulo="Voltar para a conta" onPress={() => router.replace('/conta')} />
            </View>
          )}
        </View>
      </ScrollView>
    </>
  );
}

function Conteudo({ meuEmail }: { meuEmail: string }) {
  const [resumo, setResumo] = useState<RespostaResumo | null>(null);
  const { pendencias } = useNovidades();
  const [erroResumo, setErroResumo] = useState<CodigoErro | null>(null);

  const recarregarResumo = useCallback(async () => {
    const r = await carregarResumo();
    if (r.ok) {
      setResumo(r.dados);
      setErroResumo(null);
    } else setErroResumo(r.erro);
  }, []);

  useEffect(() => {
    // Carga inicial: o estado muda só depois da resposta da API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void recarregarResumo();
  }, [recarregarResumo]);

  return (
    <>
      <Text style={styles.apoio}>Visão geral do Maluvya e o que você pode fazer como admin.</Text>

      <Secao titulo="Visão geral">
        {erroResumo ? <Aviso texto={MENSAGEM_ERRO[erroResumo]} /> : null}
        <View style={styles.grade}>
          <Numero rotulo="Contas" valor={resumo?.total} destaque />
          <Numero rotulo="Alunos" valor={resumo?.aluno} />
          <Numero rotulo="Professores" valor={resumo?.professor} />
          <Numero rotulo="Admins" valor={resumo?.admin} />
          <Numero rotulo="Novas na semana" valor={resumo?.novos7Dias} />
          <Numero rotulo="Esperando confirmar o e-mail" valor={resumo?.pendentes} />
          <Numero rotulo="Posturas publicadas" valor={catalogo.poses.length} />
        </View>
        <Text style={styles.nota}>Contas contam só quem já confirmou o e-mail.</Text>
      </Secao>

      <Secao titulo="O que você pode fazer">
        <View style={styles.grade}>
          <Atalho testID="ir-atendimento" titulo="Atendimento" texto="Chamados de alunos e professores: responder, anotar e acompanhar." espera={pendencias?.chamados} rotuloEspera="para atender" onPress={() => router.push('/admin/atendimento')} />
          <Atalho testID="ir-publicacoes" titulo="Sequências prontas" texto="Aprovar o que os professores enviam e retirar do ar o que precisar." espera={pendencias?.publicacoes} rotuloEspera="para aprovar" onPress={() => router.push('/admin/publicacoes')} />
          <Atalho testID="ir-minhas-publicacoes" titulo="Publicar uma sequência" texto="Criar e editar as sequências prontas do Maluvya. Entram no ar na hora." onPress={() => router.push('/publicacoes')} />
          {EM_BREVE.map((f) => (
            <View key={f.titulo} style={[styles.funcao, styles.funcaoEmBreve]}>
              <Selo rotulo="Em breve" fundo={cor.pele} />
              <Text style={styles.funcaoTitulo}>{f.titulo}</Text>
              <Text style={styles.funcaoTexto}>{f.texto}</Text>
            </View>
          ))}
        </View>
      </Secao>

      <Secao titulo="Usuários">
        <Usuarios meuEmail={meuEmail} aoMudar={recarregarResumo} />
      </Secao>
    </>
  );
}

function Atalho({ titulo, texto, espera, rotuloEspera, onPress, testID }: { titulo: string; texto: string; espera?: number; rotuloEspera?: string; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} onPress={onPress} style={({ pressed }) => [styles.funcao, pressed && { opacity: 0.85 }]} accessibilityRole="button">
      {espera ? <Selo rotulo={`${espera} ${rotuloEspera}`} fundo={cor.bochecha} /> : null}
      <Text style={styles.funcaoTitulo}>{titulo}</Text>
      <Text style={styles.funcaoTexto}>{texto}</Text>
    </Pressable>
  );
}

function Usuarios({ meuEmail, aoMudar }: { meuEmail: string; aoMudar: () => void }) {
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(1);
  const [lista, setLista] = useState<UsuarioAdmin[] | null>(null);
  const [temMais, setTemMais] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [troca, setTroca] = useState<{ usuario: UsuarioAdmin; papel: Papel } | null>(null);
  const [trocando, setTrocando] = useState(false);

  const carregar = useCallback(async (termo: string, p: number) => {
    setCarregando(true);
    setErro(null);
    const r = await buscarUsuarios(termo.trim(), p);
    setCarregando(false);
    if (!r.ok) {
      setErro(r.campos ? Object.values(r.campos).join(' ') : MENSAGEM_ERRO[r.erro]);
      return;
    }
    setLista(r.dados.usuarios);
    setTemMais(r.dados.temMais);
    setPagina(r.dados.pagina);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar('', 1);
  }, [carregar]);

  const confirmar = async () => {
    if (!troca) return;
    setTrocando(true);
    setErro(null);
    const r = await mudarPapel(troca.usuario.id, troca.papel);
    setTrocando(false);
    if (!r.ok) {
      setErro(MENSAGEM_ERRO[r.erro]);
      return;
    }
    setLista((atual) => atual?.map((u) => (u.id === r.dados.usuarioId ? { ...u, papel: r.dados.papel } : u)) ?? null);
    setAviso(`${troca.usuario.nome} agora é ${ROTULO_PAPEL[r.dados.papel].toLowerCase()}. A pessoa vai precisar entrar de novo.`);
    setTroca(null);
    aoMudar();
  };

  return (
    <View style={styles.bloco}>
      <View style={styles.linhaBusca}>
        <TextInput
          testID="admin-busca"
          value={busca}
          onChangeText={setBusca}
          onSubmitEditing={() => carregar(busca, 1)}
          placeholder="Buscar por e-mail"
          placeholderTextColor={cor.tinta2}
          accessibilityLabel="Buscar por e-mail"
          autoCapitalize="none"
          autoCorrect={false}
          inputMode="email"
          returnKeyType="search"
          style={styles.input}
        />
        <Pressable testID="admin-buscar" onPress={() => carregar(busca, 1)} style={styles.botaoBusca} accessibilityRole="button">
          <Text style={styles.botaoBuscaTxt}>Buscar</Text>
        </Pressable>
      </View>

      {aviso ? <Aviso tipo="info" texto={aviso} /> : null}
      {erro ? <Aviso texto={erro} /> : null}

      {lista === null ? (
        <ActivityIndicator color={cor.contorno} accessibilityLabel="Carregando usuários" />
      ) : lista.length === 0 ? (
        <Text style={styles.apoio}>Nenhuma conta encontrada.</Text>
      ) : (
        lista.map((u) => {
          const souEu = u.email.toLowerCase() === meuEmail.toLowerCase();
          const pedindo = troca?.usuario.id === u.id ? troca : null;
          return (
            <View key={u.id} style={styles.usuario} testID={`usuario-${u.email}`}>
              <View style={styles.usuarioTopo}>
                <View style={{ flex: 1, minWidth: 200 }}>
                  <Text style={styles.usuarioNome}>
                    {u.nome}
                    {souEu ? <Text style={styles.voce}> · você</Text> : null}
                  </Text>
                  <Text style={styles.usuarioEmail}>{u.email}</Text>
                  <Text style={styles.nota}>
                    Desde {dataCurta(u.criadoEm)}
                    {u.confirmado ? '' : ' · ainda não confirmou o e-mail'}
                  </Text>
                </View>
                <View style={styles.papeis} accessibilityRole="radiogroup" accessibilityLabel={`Papel de ${u.nome}`}>
                  {PAPEIS.map((p) => (
                    <Chip
                      key={p}
                      testID={`papel-${u.email}-${p}`}
                      rotulo={ROTULO_PAPEL[p]}
                      selecionado={(pedindo?.papel ?? u.papel) === p}
                      desativado={souEu || trocando}
                      onPress={souEu || p === u.papel ? undefined : () => setTroca({ usuario: u, papel: p })}
                    />
                  ))}
                </View>
              </View>
              {souEu ? <Text style={styles.nota}>Ninguém muda o próprio papel.</Text> : null}
              {pedindo ? (
                <View style={styles.confirmacao}>
                  <Text style={styles.confirmacaoTxt}>
                    Mudar {u.nome} de {ROTULO_PAPEL[u.papel].toLowerCase()} para {ROTULO_PAPEL[pedindo.papel].toLowerCase()}? A pessoa
                    sai da conta em todos os aparelhos e entra de novo já com o papel novo.
                  </Text>
                  <View style={styles.confirmacaoBotoes}>
                    <Botao testID="confirmar-papel" rotulo="Confirmar" ocupado={trocando} onPress={confirmar} />
                    <Botao secundario rotulo="Cancelar" onPress={() => setTroca(null)} />
                  </View>
                </View>
              ) : null}
            </View>
          );
        })
      )}

      {lista && (pagina > 1 || temMais) ? (
        <View style={styles.paginas}>
          <Pressable
            onPress={pagina > 1 && !carregando ? () => carregar(busca, pagina - 1) : undefined}
            style={[styles.botaoPagina, pagina <= 1 && styles.inativo]}
            accessibilityRole="button"
            accessibilityState={{ disabled: pagina <= 1 }}
          >
            <Text style={styles.botaoPaginaTxt}>Anterior</Text>
          </Pressable>
          <Text style={styles.nota}>Página {pagina}</Text>
          <Pressable
            onPress={temMais && !carregando ? () => carregar(busca, pagina + 1) : undefined}
            style={[styles.botaoPagina, !temMais && styles.inativo]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !temMais }}
          >
            <Text style={styles.botaoPaginaTxt}>Próxima</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View style={styles.secao}>
      <Text style={styles.secaoTitulo} accessibilityRole="header">
        {titulo}
      </Text>
      {children}
    </View>
  );
}

function Numero({ rotulo, valor, destaque }: { rotulo: string; valor: number | undefined; destaque?: boolean }) {
  return (
    <View style={[styles.numero, destaque && styles.numeroDestaque]} accessibilityLabel={`${rotulo}: ${valor ?? 'carregando'}`}>
      <Text style={styles.numeroValor}>{valor ?? '–'}</Text>
      <Text style={styles.numeroRotulo}>{rotulo}</Text>
    </View>
  );
}

const cartao = {
  borderRadius: raio.bloco,
  borderWidth: traco,
  borderColor: cor.contorno,
  backgroundColor: cor.branco,
  boxShadow: `${sombra}px ${sombra}px 0 ${cor.contorno}`,
} as const;

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.papel },
  coluna: { width: '100%', maxWidth: LARGURA, alignSelf: 'center', paddingHorizontal: 20 },
  voltar: { width: alvo, height: alvo, marginLeft: -12, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontFamily: fonte.nome, fontSize: tam.display, lineHeight: 42, color: cor.contorno, marginTop: 8 },
  apoio: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2, marginTop: 6 },
  bloco: { gap: 14, marginTop: 8 },
  secao: { marginTop: 32, gap: 14 },
  secaoTitulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  numero: { ...cartao, flexGrow: 1, flexBasis: 150, padding: 16, gap: 2 },
  numeroDestaque: { backgroundColor: cor.regata },
  numeroValor: { fontFamily: fonte.nome, fontSize: tam.titulo, color: cor.contorno },
  numeroRotulo: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
  nota: { fontFamily: fonte.texto, fontSize: tam.mini, lineHeight: 19, color: cor.tinta2 },
  funcao: { ...cartao, flexGrow: 1, flexBasis: 260, padding: 16, gap: 8 },
  funcaoEmBreve: { backgroundColor: cor.papel, boxShadow: 'none', borderStyle: 'dashed' },
  funcaoTitulo: { fontFamily: fonte.negrito, fontSize: tam.corpo, color: cor.contorno },
  funcaoTexto: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2 },
  linhaBusca: { flexDirection: 'row', gap: 10 },
  input: {
    flex: 1,
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.contorno,
    backgroundColor: cor.branco,
    fontFamily: fonte.texto,
    fontSize: tam.corpo,
    color: cor.contorno,
  },
  botaoBusca: { minHeight: 52, paddingHorizontal: 20, borderRadius: 999, backgroundColor: cor.calca, alignItems: 'center', justifyContent: 'center' },
  botaoBuscaTxt: { fontFamily: fonte.negrito, fontSize: tam.corpo, color: cor.branco },
  usuario: { ...cartao, padding: 16, gap: 10 },
  usuarioTopo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  usuarioNome: { fontFamily: fonte.negrito, fontSize: tam.corpo, color: cor.contorno },
  voce: { fontFamily: fonte.semi, color: cor.calca },
  usuarioEmail: { fontFamily: fonte.texto, fontSize: tam.peq, color: cor.contorno },
  papeis: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  confirmacao: { padding: 14, borderRadius: raio.bloco, backgroundColor: cor.pele, gap: 10 },
  confirmacaoTxt: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.contorno },
  confirmacaoBotoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  paginas: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  botaoPagina: { minHeight: alvo, paddingHorizontal: 18, borderRadius: 999, borderWidth: traco, borderColor: cor.contorno, backgroundColor: cor.branco, justifyContent: 'center' },
  botaoPaginaTxt: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
  inativo: { opacity: 0.4 },
});
