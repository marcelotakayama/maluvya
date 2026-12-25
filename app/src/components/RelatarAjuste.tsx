import type { PedidoAbrirChamado, RespostaChamado } from '@maluvya/contrato';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Aviso, Botao, CampoTexto, Link } from '@/components/conta/Formulario';
import { poseEm } from '@/lib/catalogo';
import { t } from '@/lib/idioma';
import { novoId } from '@/lib/novoId';
import { contextoDoAparelho } from '@/lib/suporte/contexto';
import { useAcao } from '@/lib/useRecurso';
import { cor, criarEstilos, fonte, raio, tam, traco } from '@/theme/tokens';

/** Professor e admin contam o que mudar na postura, e isso já vira um chamado no atendimento. */
export function RelatarAjuste({ slug }: { slug: string }) {
  const { erros, aviso, ocupado, mandar, limparErro } = useAcao();
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  // Repetir o envio depois de uma falha não abre outro chamado.
  const [id, setId] = useState(novoId);
  const [enviado, setEnviado] = useState<string | null>(null);

  async function enviar() {
    const corpo: PedidoAbrirChamado = {
      id,
      categoria: 'conteudo',
      // Quem atende lê em português, com o nome que está no vault.
      assunto: `Ajuste na postura: ${poseEm(slug, 'pt')?.nome ?? slug}`.slice(0, 120),
      descricao: texto,
      anexos: [],
      contexto: contextoDoAparelho(`postura ${slug} · `),
    };
    if (!(await mandar<RespostaChamado>('/suporte/abrir', corpo))) return;
    setEnviado(id);
    setId(novoId());
    setTexto('');
    setAberto(false);
  }

  return (
    <View style={styles.bloco} testID="relatar-ajuste">
      <Text style={styles.titulo} accessibilityRole="header">
        {t('Relatar um ajuste')}
      </Text>
      <Text style={styles.texto}>{t('Só professores e admins veem isto. O relato vira um chamado no atendimento.')}</Text>
      {enviado && (
        <>
          <Aviso tipo="info" texto={t('Ajuste enviado. Obrigado por cuidar da biblioteca.')} />
          <Link
            testID="ver-chamado-do-ajuste"
            rotulo={t('Ver o chamado')}
            onPress={() => router.push({ pathname: '/suporte/chamado', params: { id: enviado } })}
          />
        </>
      )}
      {aberto ? (
        <>
          <CampoTexto
            testID="texto-do-ajuste"
            rotulo={t('O que precisa mudar?')}
            dica={t('Diga onde está o problema (ilustração, passo, cuidado) e como deveria ficar.')}
            value={texto}
            onChangeText={(novo) => {
              setTexto(novo);
              limparErro('descricao');
            }}
            erro={erros.descricao ?? erros.assunto}
            maxLength={4000}
          />
          {aviso ? <Aviso texto={aviso} /> : null}
          <Botao testID="enviar-ajuste" rotulo={t('Enviar o ajuste')} ocupado={ocupado} onPress={enviar} />
        </>
      ) : (
        <Botao
          testID="abrir-ajuste"
          secundario
          rotulo={enviado ? t('Relatar outro ajuste') : t('Relatar um ajuste')}
          onPress={() => {
            setEnviado(null);
            setAberto(true);
          }}
        />
      )}
    </View>
  );
}

const styles = criarEstilos(() => ({
  bloco: { gap: 12, padding: 18, borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.borda, backgroundColor: cor.azulClaro },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  texto: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.contorno },
}));
