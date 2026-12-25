import type { CategoriaChamado, RespostaChamado } from '@maluvya/contrato';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Chip } from '@/components/Chip';
import { Aviso, Botao, Campo, CampoTexto, TelaConta } from '@/components/conta/Formulario';
import { EscolherAnexos } from '@/components/suporte/EscolherAnexos';
import { novoId } from '@/lib/novoId';
import { contextoDoAparelho } from '@/lib/suporte/contexto';
import { chavesDe, ROTULO_CATEGORIA } from '@/lib/suporte/rotulos';
import { useAnexos } from '@/lib/suporte/useAnexos';
import { useAcao } from '@/lib/useRecurso';
import { cor, fonte, tam, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

const DICA: Partial<Record<CategoriaChamado, string>> = {
  erro: 'O que você estava fazendo e o que apareceu na tela? Um print ajuda muito.',
  sugestao: 'O que você gostaria de fazer no app e ainda não consegue?',
  conteudo: 'Diga qual postura ou sequência e o que está errado ou faltando.',
};

export default function NovoChamado() {
  const { erros, aviso, ocupado, mandar, limparErro } = useAcao();
  const anexos = useAnexos();
  // Quem vem de uma postura ou de um perfil já traz do que se trata.
  const pedido = useLocalSearchParams<{ categoria?: string; assunto?: string }>();
  const [id] = useState(novoId);
  const [categoria, setCategoria] = useState<CategoriaChamado | null>(
    () => chavesDe(ROTULO_CATEGORIA).find((c) => c === pedido.categoria) ?? null,
  );
  const [assunto, setAssunto] = useState(pedido.assunto?.slice(0, 120) ?? '');
  const [descricao, setDescricao] = useState('');

  async function abrir() {
    const corpo = { id, categoria: categoria ?? undefined, assunto, descricao, anexos: anexos.ids, contexto: contextoDoAparelho() };
    if (await mandar<RespostaChamado>('/suporte/abrir', corpo)) router.replace({ pathname: '/suporte/chamado', params: { id } });
  }

  return (
    <TelaConta titulo={t('Novo chamado')}>
      <View style={styles.campo}>
        <Text style={styles.rotulo}>{t('Sobre o que é?')}</Text>
        <View style={styles.chips}>
          {chavesDe(ROTULO_CATEGORIA).map((c) => (
            <Chip
              key={c}
              testID={`categoria-${c}`}
              rotulo={t(ROTULO_CATEGORIA[c])}
              selecionado={categoria === c}
              onPress={() => {
                setCategoria(c);
                limparErro('categoria');
              }}
            />
          ))}
        </View>
        {erros.categoria ? <Text style={styles.erro}>{erros.categoria}</Text> : null}
      </View>
      <Campo
        testID="assunto"
        rotulo={t('Assunto')}
        value={assunto}
        onChangeText={(t) => {
          setAssunto(t);
          limparErro('assunto');
        }}
        erro={erros.assunto}
        maxLength={120}
      />
      <CampoTexto
        testID="descricao-chamado"
        rotulo={t('Descrição')}
        value={descricao}
        onChangeText={(t) => {
          setDescricao(t);
          limparErro('descricao');
        }}
        erro={erros.descricao}
        dica={categoria && DICA[categoria] ? t(DICA[categoria]) : undefined}
        maxLength={4000}
      />
      <EscolherAnexos anexos={anexos} erro={erros.anexos} />
      <Text style={styles.nota}>
        {t('Enviamos junto a versão do app e o tipo do seu aparelho. Não mande senhas nem dados de cartão: nunca pedimos isso.')}
      </Text>
      {aviso ? <Aviso texto={aviso} /> : null}
      <Botao testID="enviar-chamado" rotulo={t('Enviar')} ocupado={ocupado || anexos.enviando} onPress={abrir} />
    </TelaConta>
  );
}

const styles = criarEstilos(() => ({
  campo: { gap: 8 },
  rotulo: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  nota: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2 },
  erro: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.erro },
}));
