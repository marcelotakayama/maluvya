import type { RespostaResumo } from '@maluvya/contrato';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Avaliacoes } from '@/components/admin/Avaliacoes';
import { cartao } from '@/components/admin/cartao';
import { Usuarios } from '@/components/admin/Usuarios';
import { Aviso } from '@/components/conta/Formulario';
import { Selo } from '@/components/Selo';
import { TelaAdmin } from '@/components/TelaAdmin';
import { catalogo } from '@/lib/catalogo';
import { MENSAGEM_ERRO } from '@/lib/conta/mensagens';
import { useNovidades } from '@/lib/NovidadesProvider';
import { useRecurso } from '@/lib/useRecurso';
import { cor, fonte, tam, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

/** Ainda não existem; aparecem para dar a visão do que vem. */
const EM_BREVE: { titulo: string; texto: string }[] = [
  { titulo: 'Biblioteca de posturas', texto: 'Editar e retirar posturas pelo app. Hoje elas são publicadas pelo Obsidian.' },
];

export default function PainelAdmin() {
  return (
    <TelaAdmin titulo={t('Painel')} apoio={t('Visão geral do Maluvya e o que você pode fazer como admin.')}>
      {() => <Conteudo />}
    </TelaAdmin>
  );
}

function Conteudo() {
  const resumo = useRecurso<RespostaResumo>('/admin/resumo');
  const { pendencias } = useNovidades();

  return (
    <>
      <Secao titulo={t('Visão geral')}>
        {resumo.erro ? <Aviso texto={t(MENSAGEM_ERRO[resumo.erro])} /> : null}
        <View style={styles.grade}>
          <Numero rotulo={t('Contas')} valor={resumo.dados?.total} destaque />
          <Numero rotulo={t('Alunos')} valor={resumo.dados?.aluno} />
          <Numero rotulo={t('Professores')} valor={resumo.dados?.professor} />
          <Numero rotulo={t('Admins')} valor={resumo.dados?.admin} />
          <Numero rotulo={t('Novas na semana')} valor={resumo.dados?.novos7Dias} />
          <Numero rotulo={t('Esperando confirmar o e-mail')} valor={resumo.dados?.pendentes} />
          <Numero rotulo={t('Posturas publicadas')} valor={catalogo.poses.length} />
        </View>
        <Text style={styles.nota}>{t('Contas contam só quem já confirmou o e-mail.')}</Text>
      </Secao>

      <Secao titulo={t('O que você pode fazer')}>
        <View style={styles.grade}>
          <Atalho
            testID="ir-atendimento"
            titulo={t('Atendimento')}
            texto={t('Chamados de alunos e professores: responder, anotar e acompanhar.')}
            espera={pendencias?.chamados}
            rotuloEspera={t('para atender')}
            onPress={() => router.push('/admin/atendimento')}
          />
          <Atalho
            testID="ir-publicacoes"
            titulo={t('Sequências prontas')}
            texto={t('Aprovar o que os professores enviam e retirar do ar o que precisar.')}
            espera={pendencias?.publicacoes}
            rotuloEspera={t('para aprovar')}
            onPress={() => router.push('/admin/publicacoes')}
          />
          <Atalho
            testID="ir-minhas-publicacoes"
            titulo={t('Publicar uma sequência')}
            texto={t('Criar e editar as sequências prontas do Maluvya. Entram no ar na hora.')}
            onPress={() => router.push('/publicacoes')}
          />
          {EM_BREVE.map((f) => (
            <View key={f.titulo} style={[styles.funcao, styles.funcaoEmBreve]}>
              <Selo rotulo={t('Em breve')} fundo={cor.pele} />
              <Text style={styles.funcaoTitulo}>{t(f.titulo)}</Text>
              <Text style={styles.funcaoTexto}>{t(f.texto)}</Text>
            </View>
          ))}
        </View>
      </Secao>

      <Secao titulo={t('Esta prática ajudou?')}>
        <Avaliacoes />
      </Secao>

      <Secao titulo={t('Usuários')}>
        <Usuarios aoMudar={resumo.recarregar} />
      </Secao>
    </>
  );
}

function Atalho({
  titulo,
  texto,
  espera,
  rotuloEspera,
  onPress,
  testID,
}: {
  titulo: string;
  texto: string;
  espera?: number;
  rotuloEspera?: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [styles.funcao, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
    >
      {espera ? <Selo rotulo={`${espera} ${rotuloEspera}`} fundo={cor.bochecha} /> : null}
      <Text style={styles.funcaoTitulo}>{titulo}</Text>
      <Text style={styles.funcaoTexto}>{texto}</Text>
    </Pressable>
  );
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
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
    <View style={[styles.numero, destaque && styles.numeroDestaque]} accessibilityLabel={`${rotulo}: ${valor ?? t('carregando')}`}>
      <Text style={styles.numeroValor}>{valor ?? '–'}</Text>
      <Text style={styles.numeroRotulo}>{rotulo}</Text>
    </View>
  );
}

const styles = criarEstilos(() => ({
  secao: { marginTop: 32, gap: 14 },
  secaoTitulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  numero: { ...cartao(), flexGrow: 1, flexBasis: 150, padding: 16, gap: 2 },
  numeroDestaque: { backgroundColor: cor.regata },
  numeroValor: { fontFamily: fonte.nome, fontSize: tam.titulo, color: cor.contorno },
  numeroRotulo: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
  nota: { fontFamily: fonte.texto, fontSize: tam.mini, lineHeight: 19, color: cor.tinta2 },
  funcao: { ...cartao(), flexGrow: 1, flexBasis: 260, padding: 16, gap: 8 },
  funcaoEmBreve: { backgroundColor: cor.papel, boxShadow: 'none', borderStyle: 'dashed' },
  funcaoTitulo: { fontFamily: fonte.negrito, fontSize: tam.corpo, color: cor.contorno },
  funcaoTexto: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2 },
}));
