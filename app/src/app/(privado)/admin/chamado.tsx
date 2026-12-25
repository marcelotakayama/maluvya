import type { PedidoAlterarChamado, RespostaChamadoAdmin, StatusChamado } from '@maluvya/contrato';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Chip } from '@/components/Chip';
import { ComRecurso } from '@/components/ComRecurso';
import { Aviso, Botao, CampoTexto } from '@/components/conta/Formulario';
import { Selo } from '@/components/Selo';
import { Dialogo } from '@/components/sequencias/Dialogo';
import { Conversa } from '@/components/suporte/Conversa';
import { EscolherAnexos } from '@/components/suporte/EscolherAnexos';
import { TelaAdmin } from '@/components/TelaAdmin';
import { ROTULO_PAPEL } from '@/lib/conta/mensagens';
import { novoId } from '@/lib/novoId';
import {
  chavesDe,
  fundoDoStatus,
  quando,
  ROTULO_CATEGORIA,
  ROTULO_PRIORIDADE,
  ROTULO_STATUS_ADMIN,
  TEXTO_SINAL,
} from '@/lib/suporte/rotulos';
import { useAnexos } from '@/lib/suporte/useAnexos';
import { useAcao, useRecurso } from '@/lib/useRecurso';
import { cor, fonte, raio, tam, traco, criarEstilos } from '@/theme/tokens';

type Chamado = RespostaChamadoAdmin['chamado'];
type Definir = (r: RespostaChamadoAdmin) => void;
/** Situação em que a resposta deixa o chamado. */
const DEPOIS: { [K in StatusChamado]?: string } = {
  aguardando: 'Esperar a pessoa',
  em_atendimento: 'Seguir em atendimento',
  resolvido: 'Marcar como resolvido',
};

export default function AtenderChamado() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <TelaAdmin titulo="Chamado">{() => <Carregar id={id} />}</TelaAdmin>;
}

function Carregar({ id }: { id: string }) {
  // Traz réplica nova e renova os links dos anexos, que valem 10 minutos.
  const recurso = useRecurso<RespostaChamadoAdmin>(`/admin/chamado?id=${encodeURIComponent(id)}`, 60_000);
  return (
    <ComRecurso recurso={recurso}>
      {({ chamado: c }) => (
        <>
          <Cabecalho chamado={c} />
          <Verificacao chamado={c} definir={recurso.definir} recarregar={recurso.recarregar} />
          <Conversa mensagens={c.mensagens} eu="atendimento" />
          <Escrever chamado={c} definir={recurso.definir} />
          <Organizar chamado={c} definir={recurso.definir} />
        </>
      )}
    </ComRecurso>
  );
}

function Cabecalho({ chamado: c }: { chamado: Chamado }) {
  return (
    <View style={{ gap: 6 }}>
      <Selo testID="status" rotulo={ROTULO_STATUS_ADMIN[c.status]} fundo={fundoDoStatus(c.status)} />
      <Text testID="assunto" style={styles.assunto} accessibilityRole="header">
        {c.assunto}
      </Text>
      <Text style={styles.detalhe}>{`#${c.numero} · ${ROTULO_CATEGORIA[c.categoria]} · aberto em ${quando(c.criadoEm)}`}</Text>
      <Text
        style={styles.detalhe}
        selectable
      >{`${c.nome} · ${c.email} · ${ROTULO_PAPEL[c.papel]} desde ${new Date(c.pessoa.desde).toLocaleDateString('pt-BR')} · ${c.pessoa.chamados === 1 ? '1 chamado' : `${c.pessoa.chamados} chamados`}`}</Text>
      {c.contexto ? <Text style={styles.detalhe}>{c.contexto}</Text> : null}
      <Text testID="responsavel" style={styles.detalhe}>
        {c.responsavel ? `Com ${c.responsavel}` : 'Sem responsável'}
      </Text>
    </View>
  );
}

/** O que a API achou estranho e o que fazer com isso. */
function Verificacao({ chamado: c, definir, recarregar }: { chamado: Chamado; definir: Definir; recarregar: () => Promise<void> }) {
  const { aviso, ocupado, mandar } = useAcao();
  const [spam, setSpam] = useState(false);
  const { bloqueadaAte } = c.pessoa;
  const alterar = (m: Omit<PedidoAlterarChamado, 'id'>) => mandar('/admin/chamados/alterar', { id: c.id, ...m }, definir);
  const bloquear = async (sim: boolean) => {
    if (await mandar('/admin/chamados/bloquear', { usuarioId: c.pessoa.id, bloquear: sim })) await recarregar();
  };
  return (
    <>
      {c.suspeito && (
        <View testID="suspeito" style={styles.alerta}>
          <Text style={styles.grupo}>Este chamado parece abuso. Confira antes de responder.</Text>
          {c.sinais.map((s) => (
            <Text key={s} style={styles.detalhe}>{`• ${TEXTO_SINAL[s]}`}</Text>
          ))}
          <Botao testID="nao-e-abuso" secundario rotulo="Está tudo certo" ocupado={ocupado} onPress={() => alterar({ suspeito: false })} />
        </View>
      )}
      {bloqueadaAte && (
        <View style={styles.alerta}>
          <Text
            style={styles.grupo}
          >{`Atendimento suspenso para esta pessoa até ${new Date(bloqueadaAte).toLocaleDateString('pt-BR')}.`}</Text>
          <Botao testID="desbloquear" secundario rotulo="Liberar" ocupado={ocupado} onPress={() => bloquear(false)} />
        </View>
      )}
      {aviso && !spam ? <Aviso texto={aviso} /> : null}
      <View style={styles.chips}>
        {c.status !== 'spam' && <Chip testID="marcar-spam" rotulo="Marcar como spam" onPress={() => setSpam(true)} />}
        {!bloqueadaAte && (
          <Chip testID="bloquear" rotulo="Suspender a pessoa por 30 dias" desativado={ocupado} onPress={() => bloquear(true)} />
        )}
      </View>
      {spam && (
        <Dialogo
          titulo="Marcar como spam?"
          texto={`O chamado é encerrado sem aviso.${c.pessoa.spam >= 2 ? ' É o terceiro desta pessoa: o atendimento dela fica suspenso por 30 dias.' : ''}`}
          ficar="Voltar"
          onFicar={() => setSpam(false)}
          seguir="Marcar como spam"
          onSeguir={async () => {
            if (await alterar({ status: 'spam' })) setSpam(false);
          }}
          ocupado={ocupado}
          erro={aviso}
        />
      )}
    </>
  );
}

function Escrever({ chamado: c, definir }: { chamado: Chamado; definir: Definir }) {
  const { erros, aviso, ocupado, mandar, limparErro } = useAcao();
  const anexos = useAnexos();
  const [interna, setInterna] = useState(false);
  const [status, setStatus] = useState<StatusChamado>('aguardando');
  const [texto, setTexto] = useState('');
  const [proxima, setProxima] = useState(novoId);

  async function enviar() {
    const corpo = { id: proxima, chamadoId: c.id, texto, anexos: anexos.ids, interna, ...(!interna && { status }) };
    if (!(await mandar('/admin/chamados/responder', corpo, definir))) return;
    setTexto('');
    setProxima(novoId());
    setStatus('aguardando');
    anexos.limpar();
  }

  return (
    <View style={[styles.escrever, interna && styles.escreverInterna]}>
      <View style={styles.chips}>
        <Chip testID="modo-resposta" rotulo="Resposta para a pessoa" selecionado={!interna} onPress={() => setInterna(false)} />
        <Chip testID="modo-interna" rotulo="Nota interna" selecionado={interna} onPress={() => setInterna(true)} />
      </View>
      <CampoTexto
        testID="texto-atendimento"
        rotulo={interna ? 'Nota interna' : 'Resposta'}
        dica={interna ? 'Só os admins veem. A pessoa não é avisada.' : 'A pessoa vê como "Atendimento Maluvya", sem o seu nome.'}
        value={texto}
        onChangeText={(t) => {
          setTexto(t);
          limparErro('texto');
        }}
        erro={erros.texto}
        maxLength={4000}
      />
      <EscolherAnexos anexos={anexos} erro={erros.anexos} />
      {!interna && (
        <View style={{ gap: 8 }}>
          <Text style={styles.grupo}>Depois de enviar</Text>
          <View style={styles.chips}>
            {(Object.keys(DEPOIS) as (keyof typeof DEPOIS)[]).map((s) => (
              <Chip key={s} testID={`depois-${s}`} rotulo={DEPOIS[s]!} selecionado={status === s} onPress={() => setStatus(s)} />
            ))}
          </View>
        </View>
      )}
      {aviso ? <Aviso texto={aviso} /> : null}
      <Botao
        testID="enviar-atendimento"
        rotulo={interna ? 'Salvar nota interna' : 'Enviar resposta'}
        ocupado={ocupado || anexos.enviando}
        onPress={enviar}
      />
    </View>
  );
}

function Organizar({ chamado: c, definir }: { chamado: Chamado; definir: Definir }) {
  const { aviso, ocupado, mandar } = useAcao();
  const alterar = (m: Omit<PedidoAlterarChamado, 'id'>) => void mandar('/admin/chamados/alterar', { id: c.id, ...m }, definir);
  // Spam tem botão próprio, com confirmação.
  const situacoes = chavesDe(ROTULO_STATUS_ADMIN).filter((s) => s !== 'spam');
  return (
    <View style={{ gap: 16 }}>
      {aviso ? <Aviso texto={aviso} /> : null}
      <Grupo titulo="Situação">
        {situacoes.map((s) => (
          <Chip
            key={s}
            testID={`status-${s}`}
            rotulo={ROTULO_STATUS_ADMIN[s]}
            selecionado={c.status === s}
            desativado={ocupado}
            onPress={() => c.status !== s && alterar({ status: s })}
          />
        ))}
      </Grupo>
      <Grupo titulo="Prioridade">
        {chavesDe(ROTULO_PRIORIDADE).map((p) => (
          <Chip
            key={p}
            testID={`prioridade-${p}`}
            rotulo={ROTULO_PRIORIDADE[p]}
            selecionado={c.prioridade === p}
            desativado={ocupado}
            onPress={() => alterar({ prioridade: p })}
          />
        ))}
      </Grupo>
      <Grupo titulo="Tipo">
        {chavesDe(ROTULO_CATEGORIA).map((k) => (
          <Chip
            key={k}
            testID={`tipo-${k}`}
            rotulo={ROTULO_CATEGORIA[k]}
            selecionado={c.categoria === k}
            desativado={ocupado}
            onPress={() => alterar({ categoria: k })}
          />
        ))}
      </Grupo>
      <Grupo titulo="Responsável">
        <Chip testID="assumir" rotulo="Assumir" desativado={ocupado} onPress={() => alterar({ responsavel: 'eu' })} />
        {c.responsavel && (
          <Chip testID="soltar" rotulo="Deixar sem responsável" desativado={ocupado} onPress={() => alterar({ responsavel: 'ninguem' })} />
        )}
      </Grupo>
    </View>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.grupo}>{titulo}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

const styles = criarEstilos(() => ({
  assunto: { fontFamily: fonte.nome, fontSize: tam.titulo, lineHeight: 34, color: cor.contorno },
  detalhe: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2 },
  grupo: { fontFamily: fonte.semi, fontSize: tam.peq, lineHeight: 22, color: cor.contorno },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  alerta: { gap: 8, padding: 14, borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.borda, backgroundColor: cor.fundoErro },
  escrever: { gap: 14, padding: 16, borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.borda, backgroundColor: cor.papel },
  escreverInterna: { backgroundColor: cor.pele, borderStyle: 'dashed' },
}));
