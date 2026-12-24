import type { Papel, RespostaPapelTrocado, RespostaUsuarios, UsuarioAdmin } from '@maluvya/contrato';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { cartao } from '@/components/admin/cartao';
import { Chip } from '@/components/Chip';
import { Aviso, Botao } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO, ROTULO_PAPEL } from '@/lib/conta/mensagens';
import { useAcao, useRecurso } from '@/lib/useRecurso';
import { alvo, cor, fonte, raio, tam, traco } from '@/theme/tokens';

const PAPEIS: Papel[] = ['aluno', 'professor', 'admin'];
const dataCurta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

/** Lista de contas, com busca, páginas e troca de papel com confirmação. */
export function Usuarios({ aoMudar }: { aoMudar: () => void }) {
  const { estado } = useConta();
  const [busca, setBusca] = useState('');
  /** O que está sendo mostrado; a busca digitada só vale depois de confirmada. */
  const [pedido, setPedido] = useState({ busca: '', pagina: 1 });
  const recurso = useRecurso<RespostaUsuarios>(`/admin/usuarios?busca=${encodeURIComponent(pedido.busca)}&pagina=${pedido.pagina}`);
  const { aviso: erroTroca, ocupado, mandar } = useAcao();
  const [aviso, setAviso] = useState<string | null>(null);
  const [troca, setTroca] = useState<{ usuario: UsuarioAdmin; papel: Papel } | null>(null);

  const { dados, erro: erroLista, desatualizado: carregando } = recurso;
  const erro = erroTroca ?? (erroLista && MENSAGEM_ERRO[erroLista]);

  function procurar() {
    const termo = busca.trim();
    if (termo === pedido.busca && pedido.pagina === 1) void recurso.recarregar();
    else setPedido({ busca: termo, pagina: 1 });
  }

  const confirmar = async () => {
    if (!troca || !dados) return;
    await mandar<RespostaPapelTrocado>(
      '/admin/usuarios/papel',
      { usuarioId: troca.usuario.id, papel: troca.papel },
      ({ usuarioId, papel }) => {
        recurso.definir({ ...dados, usuarios: dados.usuarios.map((u) => (u.id === usuarioId ? { ...u, papel } : u)) });
        setAviso(`${troca.usuario.nome} agora é ${ROTULO_PAPEL[papel].toLowerCase()}. A pessoa vai precisar entrar de novo.`);
        setTroca(null);
        aoMudar();
      },
    );
  };

  return (
    <View style={styles.bloco}>
      <View style={styles.linhaBusca}>
        <TextInput
          testID="admin-busca"
          value={busca}
          onChangeText={setBusca}
          onSubmitEditing={() => procurar()}
          placeholder="Buscar por e-mail"
          placeholderTextColor={cor.tinta2}
          accessibilityLabel="Buscar por e-mail"
          autoCapitalize="none"
          autoCorrect={false}
          inputMode="email"
          returnKeyType="search"
          maxLength={254}
          style={styles.input}
        />
        <Pressable testID="admin-buscar" onPress={() => procurar()} style={styles.botaoBusca} accessibilityRole="button">
          <Text style={styles.botaoBuscaTxt}>Buscar</Text>
        </Pressable>
      </View>

      {aviso ? <Aviso tipo="info" texto={aviso} /> : null}
      {erro ? <Aviso texto={erro} /> : null}

      {!dados ? (
        erroLista ? null : (
          <ActivityIndicator color={cor.contorno} accessibilityLabel="Carregando usuários" />
        )
      ) : dados.usuarios.length === 0 ? (
        <Text style={styles.apoio}>Nenhuma conta encontrada.</Text>
      ) : (
        dados.usuarios.map((u) => {
          const souEu = estado.status === 'logado' && u.email.toLowerCase() === estado.email.toLowerCase();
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
                      desativado={souEu || ocupado}
                      onPress={souEu || p === u.papel ? undefined : () => setTroca({ usuario: u, papel: p })}
                    />
                  ))}
                </View>
              </View>
              {souEu ? <Text style={styles.nota}>Ninguém muda o próprio papel.</Text> : null}
              {pedindo ? (
                <View style={styles.confirmacao}>
                  <Text style={styles.confirmacaoTxt}>
                    Mudar {u.nome} de {ROTULO_PAPEL[u.papel].toLowerCase()} para {ROTULO_PAPEL[pedindo.papel].toLowerCase()}? A pessoa sai
                    da conta em todos os aparelhos e entra de novo já com o papel novo.
                  </Text>
                  <View style={styles.confirmacaoBotoes}>
                    <Botao testID="confirmar-papel" rotulo="Confirmar" ocupado={ocupado} onPress={confirmar} />
                    <Botao secundario rotulo="Cancelar" onPress={() => setTroca(null)} />
                  </View>
                </View>
              ) : null}
            </View>
          );
        })
      )}

      {dados && (dados.pagina > 1 || dados.temMais) ? (
        <View style={styles.paginas}>
          <Pressable
            onPress={dados.pagina > 1 && !carregando ? () => setPedido({ ...pedido, pagina: dados.pagina - 1 }) : undefined}
            style={[styles.botaoPagina, dados.pagina <= 1 && styles.inativo]}
            accessibilityRole="button"
            aria-disabled={dados.pagina <= 1}
          >
            <Text style={styles.botaoPaginaTxt}>Anterior</Text>
          </Pressable>
          <Text style={styles.nota}>Página {dados.pagina}</Text>
          <Pressable
            onPress={dados.temMais && !carregando ? () => setPedido({ ...pedido, pagina: dados.pagina + 1 }) : undefined}
            style={[styles.botaoPagina, !dados.temMais && styles.inativo]}
            accessibilityRole="button"
            aria-disabled={!dados.temMais}
          >
            <Text style={styles.botaoPaginaTxt}>Próxima</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco: { gap: 14, marginTop: 8 },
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
  botaoBusca: {
    minHeight: 52,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: cor.calca,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoBuscaTxt: { fontFamily: fonte.negrito, fontSize: tam.corpo, color: cor.branco },
  apoio: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2, marginTop: 6 },
  nota: { fontFamily: fonte.texto, fontSize: tam.mini, lineHeight: 19, color: cor.tinta2 },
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
  botaoPagina: {
    minHeight: alvo,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: traco,
    borderColor: cor.contorno,
    backgroundColor: cor.branco,
    justifyContent: 'center',
  },
  botaoPaginaTxt: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
  inativo: { opacity: 0.4 },
});
