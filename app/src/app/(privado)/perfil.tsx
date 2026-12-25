import type { PerfilPublico, RespostaPerfilPublico } from '@maluvya/contrato';
import { router, useLocalSearchParams } from 'expo-router';
import type { Metadata } from 'expo-router/server';
import { useState } from 'react';
import { Text } from 'react-native';
import { ComRecurso } from '@/components/ComRecurso';
import { Aviso, Botao, Link, TelaConta } from '@/components/conta/Formulario';
import { Selo } from '@/components/Selo';
import { CartaoPronta } from '@/components/sequencias/CartaoPronta';
import { compartilhar, enderecoNoSite } from '@/lib/compartilhar';
import { ROTULO_PAPEL } from '@/lib/conta/mensagens';
import { usePapel } from '@/lib/conta/usePapel';
import { useProntas } from '@/lib/sequencias/ProntasProvider';
import { useAcao, useRecurso, type Recurso } from '@/lib/useRecurso';
import { cor, criarEstilos, fonte, tam } from '@/theme/tokens';
import { foraDosBuscadores } from '@/lib/site';
import { t } from '@/lib/idioma';

export const generateMetadata = (): Metadata => foraDosBuscadores('Perfil');

/** O perfil que alguém escolheu mostrar: `/perfil?id=`. */
export default function TelaPerfil() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  const recurso = useRecurso<RespostaPerfilPublico>(`/perfis?id=${encodeURIComponent(id)}`);
  const perfil = recurso.dados?.perfil;
  return (
    <TelaConta titulo={perfil?.nome ?? t('Perfil')} pagina={t('Perfil')}>
      {recurso.erro === 'inexistente' || recurso.erro === 'dados_invalidos' ? (
        <Text style={styles.texto}>{t('Este perfil não existe ou não está mais visível.')}</Text>
      ) : (
        <ComRecurso recurso={recurso}>{(d) => <Conteudo perfil={d.perfil} recurso={recurso} />}</ComRecurso>
      )}
    </TelaConta>
  );
}

function Conteudo({ perfil: p, recurso }: { perfil: PerfilPublico; recurso: Recurso<RespostaPerfilPublico> }) {
  const { admin } = usePapel();
  const { aviso, ocupado, mandar } = useAcao();
  const [recado, setRecado] = useState<string | null>(null);
  const endereco = enderecoNoSite(`/perfil?id=${p.id}`);
  return (
    <>
      <Selo testID="perfil-papel" rotulo={t(ROTULO_PAPEL[p.papel])} fundo={p.papel === 'aluno' ? cor.azulClaro : cor.regata} />
      {p.oculto ? <Aviso texto={t('Oculto. Só quem administra o Maluvya vê esta página.')} /> : null}
      {p.apresentacao ? (
        <Text testID="perfil-texto" style={styles.apresentacao}>
          {p.apresentacao}
        </Text>
      ) : null}
      {p.papel !== 'aluno' && <Publicadas perfil={p} />}
      {recado ? <Aviso tipo="info" texto={recado} /> : null}
      {endereco && !p.oculto ? (
        <Botao
          testID="compartilhar-perfil"
          secundario
          rotulo={t('Compartilhar este perfil')}
          onPress={async () => setRecado(await compartilhar(t('{nome} no Maluvya', { nome: p.nome }), endereco))}
        />
      ) : null}
      {aviso ? <Aviso texto={aviso} /> : null}
      {admin ? (
        <Botao
          testID="ocultar-perfil"
          secundario
          ocupado={ocupado}
          rotulo={p.oculto ? t('Mostrar de novo') : t('Ocultar este perfil')}
          onPress={() =>
            void mandar('/admin/perfis/ocultar', { id: p.id, oculto: !p.oculto }, () =>
              recurso.definir({ perfil: { ...p, oculto: !p.oculto } }),
            )
          }
        />
      ) : (
        <Link
          testID="denunciar-perfil"
          rotulo={t('Avisar sobre um problema neste perfil')}
          onPress={() =>
            router.push({
              pathname: '/suporte/novo',
              params: { categoria: 'conteudo', assunto: t('Problema no perfil {nome}', { nome: p.nome }).slice(0, 120) },
            })
          }
        />
      )}
    </>
  );
}

function Publicadas({ perfil }: { perfil: PerfilPublico }) {
  const { dados } = useProntas();
  const dele = dados?.prontas.filter((s) => s.autorPerfil === perfil.id) ?? [];
  if (!dele.length) return null;
  return (
    <>
      <Text style={styles.titulo} accessibilityRole="header">
        {t('Sequências publicadas')}
      </Text>
      {dele.map((s) => (
        <CartaoPronta key={s.id} pronta={s} />
      ))}
    </>
  );
}

const styles = criarEstilos(() => ({
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2 },
  apresentacao: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 26, color: cor.contorno },
}));
