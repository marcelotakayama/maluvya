import type { ChamadoAdmin, FiltrosChamados, FiltroSalvo, RespostaAtendimento, RespostaFiltros } from '@maluvya/contrato';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Adesivo } from '@/components/Adesivo';
import { Chip } from '@/components/Chip';
import { ComRecurso } from '@/components/ComRecurso';
import { Aviso, Botao, Campo, Link } from '@/components/conta/Formulario';
import { Selo } from '@/components/Selo';
import { TelaAdmin } from '@/components/TelaAdmin';
import { novoId } from '@/lib/novoId';
import {
  chavesDe,
  fundoDaPrioridade,
  fundoDoStatus,
  quando,
  ROTULO_CATEGORIA,
  ROTULO_PRIORIDADE,
  ROTULO_STATUS_ADMIN,
} from '@/lib/suporte/rotulos';
import { useAcao, useRecurso } from '@/lib/useRecurso';
import { cor, fonte, raio, tam, traco, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

const TODOS: FiltrosChamados = {
  status: [],
  categoria: [],
  prioridade: [],
  responsavel: 'todos',
  suspeitos: false,
  busca: '',
  ordem: 'recentes',
};
const ABERTOS: FiltrosChamados = { ...TODOS, status: ['aberto', 'em_atendimento'], ordem: 'prioridade' };
/** Visões que todo admin tem. As salvas são de cada um. */
const VISOES: { nome: string; filtros: FiltrosChamados }[] = [
  { nome: 'Para atender', filtros: ABERTOS },
  { nome: 'Meus', filtros: { ...ABERTOS, status: ['aberto', 'em_atendimento', 'aguardando'], responsavel: 'eu' } },
  { nome: 'Sem responsável', filtros: { ...ABERTOS, responsavel: 'ninguem' } },
  { nome: 'Suspeitos', filtros: { ...TODOS, status: ['aberto', 'em_atendimento', 'aguardando'], suspeitos: true } },
  { nome: 'Todos', filtros: TODOS },
];
const RESPONSAVEL = { todos: 'Qualquer um', eu: 'Comigo', ninguem: 'Sem responsável' };
const ORDEM = { recentes: 'Mais recentes', antigos: 'Esperando há mais tempo', prioridade: 'Prioridade' };

/** Mesma seleção, em qualquer ordem de toque. */
const chave = (f: FiltrosChamados) =>
  JSON.stringify([[...f.status].sort(), [...f.categoria].sort(), [...f.prioridade].sort(), f.responsavel, f.suspeitos, f.busca, f.ordem]);
const alternar = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
const rota = (f: FiltrosChamados, pagina: number) =>
  `/admin/chamados?${Object.entries({ ...f, pagina })
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&')}`;

export default function Atendimento() {
  return <TelaAdmin titulo={t('Atendimento')}>{() => <Central />}</TelaAdmin>;
}

function Central() {
  const [filtros, setFiltros] = useState(ABERTOS);
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(1);
  const [aberto, setAberto] = useState(false);
  const recurso = useRecurso<RespostaAtendimento>(rota(filtros, pagina), 60_000);
  const salvos = useRecurso<RespostaFiltros>('/admin/filtros');

  const aplicar = (f: FiltrosChamados) => {
    setFiltros(f);
    setBusca(f.busca);
    setPagina(1);
  };
  const mudar = (m: Partial<FiltrosChamados>) => aplicar({ ...filtros, busca: busca.trim(), ...m });
  const lista = salvos.dados?.filtros ?? [];
  const salvo = lista.find((f) => chave(f.filtros) === chave(filtros));

  return (
    <>
      <View style={styles.numeros}>
        {chavesDe(ROTULO_STATUS_ADMIN).map((s) => (
          <Pressable
            key={s}
            testID={`contagem-${s}`}
            onPress={() => aplicar({ ...TODOS, status: [s] })}
            style={[styles.numero, { backgroundColor: fundoDoStatus(s) }]}
            accessibilityRole="button"
            accessibilityLabel={t('{situacao}: {n}. Ver só esses', {
              situacao: t(ROTULO_STATUS_ADMIN[s]),
              n: recurso.dados?.contagem[s] ?? t('carregando'),
            })}
          >
            <Text style={styles.numeroValor}>{recurso.dados?.contagem[s] ?? '–'}</Text>
            <Text style={styles.numeroRotulo}>{t(ROTULO_STATUS_ADMIN[s])}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.chips}>
        {VISOES.map((v) => (
          <Chip
            key={v.nome}
            testID={`visao-${v.nome}`}
            rotulo={t(v.nome)}
            selecionado={chave(v.filtros) === chave(filtros)}
            onPress={() => aplicar(v.filtros)}
          />
        ))}
        {lista.map((f) => (
          <Chip
            key={f.id}
            testID={`salvo-${f.nome}`}
            rotulo={`★ ${f.nome}`}
            selecionado={salvo?.id === f.id}
            onPress={() => aplicar(f.filtros)}
          />
        ))}
      </View>

      <Campo
        testID="busca-chamados"
        rotulo={t('Buscar')}
        placeholder={t('Número, assunto, nome ou e-mail')}
        value={busca}
        onChangeText={setBusca}
        onSubmitEditing={() => mudar({})}
        onBlur={() => busca.trim() !== filtros.busca && mudar({})}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
      />

      <Botao testID="abrir-filtros" secundario rotulo={aberto ? t('Fechar filtros') : t('Filtrar')} onPress={() => setAberto(!aberto)} />
      {aberto && (
        <View style={styles.painel}>
          <Grupo
            titulo={t('Situação')}
            rotulos={ROTULO_STATUS_ADMIN}
            marcado={(k) => filtros.status.includes(k)}
            onPress={(k) => mudar({ status: alternar(filtros.status, k) })}
          />
          <Grupo
            titulo={t('Tipo')}
            rotulos={ROTULO_CATEGORIA}
            marcado={(k) => filtros.categoria.includes(k)}
            onPress={(k) => mudar({ categoria: alternar(filtros.categoria, k) })}
          />
          <Grupo
            titulo={t('Prioridade')}
            rotulos={ROTULO_PRIORIDADE}
            marcado={(k) => filtros.prioridade.includes(k)}
            onPress={(k) => mudar({ prioridade: alternar(filtros.prioridade, k) })}
          />
          <Grupo
            titulo={t('Responsável')}
            rotulos={RESPONSAVEL}
            marcado={(k) => filtros.responsavel === k}
            onPress={(k) => mudar({ responsavel: k })}
          />
          <Grupo
            titulo={t('Verificação')}
            rotulos={{ suspeitos: 'Só suspeitos' }}
            marcado={() => filtros.suspeitos}
            onPress={() => mudar({ suspeitos: !filtros.suspeitos })}
          />
          <Grupo titulo={t('Ordem')} rotulos={ORDEM} marcado={(k) => filtros.ordem === k} onPress={(k) => mudar({ ordem: k })} />
          <SalvarFiltro filtros={filtros} salvo={salvo} aoMudar={salvos.recarregar} />
        </View>
      )}

      {recurso.dados && recurso.erro ? <Aviso texto={t('Não foi possível atualizar a lista. Confira a internet.')} /> : null}
      <ComRecurso recurso={recurso}>
        {({ chamados, temMais }) => (
          <View style={[styles.lista, recurso.desatualizado && { opacity: 0.5 }]}>
            {chamados.length === 0 && <Text style={styles.texto}>{t('Nenhum chamado com esses filtros.')}</Text>}
            {chamados.map((c) => (
              <Cartao key={c.id} chamado={c} />
            ))}
            {(pagina > 1 || temMais) && (
              <View style={styles.paginas}>
                {pagina > 1 ? <Link testID="pagina-anterior" rotulo={t('Anterior')} onPress={() => setPagina(pagina - 1)} /> : null}
                <Text style={styles.detalhe}>{t('Página {pagina}', { pagina })}</Text>
                {temMais ? <Link testID="pagina-proxima" rotulo={t('Próxima')} onPress={() => setPagina(pagina + 1)} /> : null}
              </View>
            )}
          </View>
        )}
      </ComRecurso>
    </>
  );
}

function Grupo<K extends string>({
  titulo,
  rotulos,
  marcado,
  onPress,
}: {
  titulo: string;
  rotulos: Record<K, string>;
  marcado: (k: K) => boolean;
  onPress: (k: K) => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.grupo}>{titulo}</Text>
      <View style={styles.chips}>
        {chavesDe(rotulos).map((k) => (
          <Chip key={k} testID={`f-${k}`} rotulo={t(rotulos[k])} selecionado={marcado(k)} onPress={() => onPress(k)} />
        ))}
      </View>
    </View>
  );
}

function SalvarFiltro({
  filtros,
  salvo,
  aoMudar,
}: {
  filtros: FiltrosChamados;
  salvo: FiltroSalvo | undefined;
  aoMudar: () => Promise<void>;
}) {
  const { erros, aviso, ocupado, mandar } = useAcao();
  const [nome, setNome] = useState('');
  if (salvo) {
    return (
      <>
        {aviso ? <Aviso texto={aviso} /> : null}
        <Botao
          testID="excluir-filtro"
          secundario
          rotulo={t('Excluir o filtro "{nome}"', { nome: salvo.nome })}
          ocupado={ocupado}
          onPress={async () => {
            if (await mandar('/admin/filtros/excluir', { id: salvo.id })) await aoMudar();
          }}
        />
      </>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <Campo
        testID="nome-filtro"
        rotulo={t('Salvar esta seleção como')}
        value={nome}
        onChangeText={setNome}
        erro={erros.nome}
        placeholder={t('Ex.: Erros urgentes')}
        maxLength={40}
      />
      {aviso ? <Aviso texto={aviso} /> : null}
      <Botao
        testID="salvar-filtro"
        secundario
        rotulo={t('Salvar filtro')}
        ocupado={ocupado}
        onPress={async () => {
          if (!(await mandar('/admin/filtros/salvar', { id: novoId(), nome, filtros }))) return;
          setNome('');
          await aoMudar();
        }}
      />
    </View>
  );
}

function Cartao({ chamado: c }: { chamado: ChamadoAdmin }) {
  return (
    <Adesivo
      testID="cartao-atendimento"
      raio={raio.bloco}
      face={styles.cartao}
      onPress={() => router.push({ pathname: '/admin/chamado', params: { id: c.id } })}
      accessibilityLabel={t('Chamado {numero}, {assunto}, de {nome}. {situacao}. Prioridade {prioridade}.{suspeito}', {
        numero: c.numero,
        assunto: c.assunto,
        nome: c.nome,
        situacao: t(ROTULO_STATUS_ADMIN[c.status]),
        prioridade: t(ROTULO_PRIORIDADE[c.prioridade]),
        suspeito: c.suspeito ? t(' Suspeito.') : '',
      })}
    >
      <View style={styles.selos}>
        <Selo rotulo={t(ROTULO_STATUS_ADMIN[c.status])} fundo={fundoDoStatus(c.status)} />
        {c.prioridade !== 'normal' && <Selo rotulo={t(ROTULO_PRIORIDADE[c.prioridade])} fundo={fundoDaPrioridade(c.prioridade)} />}
        {c.suspeito && <Selo rotulo={t('Suspeito')} fundo={cor.bochecha} />}
      </View>
      <Text style={styles.assunto} numberOfLines={2}>
        {c.assunto}
      </Text>
      <Text style={styles.detalhe}>{`#${c.numero} · ${t(ROTULO_CATEGORIA[c.categoria])} · ${c.nome} (${c.email})`}</Text>
      <Text style={styles.detalhe}>
        {t('Última atividade em {quando} · {responsavel}', {
          quando: quando(c.atualizadoEm),
          responsavel: c.responsavel ? t('com {responsavel}', { responsavel: c.responsavel }) : t('sem responsável'),
        })}
      </Text>
    </Adesivo>
  );
}

const styles = criarEstilos(() => ({
  numeros: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  numero: { flexGrow: 1, flexBasis: 100, padding: 12, borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.borda },
  numeroValor: { fontFamily: fonte.nome, fontSize: tam.titulo, color: cor.contorno },
  numeroRotulo: { fontFamily: fonte.semi, fontSize: tam.mini, color: cor.contorno },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  painel: { gap: 18, padding: 16, borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.borda, backgroundColor: cor.papel },
  grupo: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
  lista: { gap: 14 },
  cartao: { padding: 14, gap: 6 },
  selos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  assunto: { fontFamily: fonte.semi, fontSize: tam.corpo, lineHeight: 24, color: cor.contorno },
  detalhe: { fontFamily: fonte.texto, fontSize: tam.mini, lineHeight: 19, color: cor.tinta2 },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2 },
  paginas: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20 },
}));
