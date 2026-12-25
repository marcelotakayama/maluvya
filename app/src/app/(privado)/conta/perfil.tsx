import type { MeuPerfil, RespostaMeuPerfil } from '@maluvya/contrato';
import { router } from 'expo-router';
import { useState } from 'react';
import { ComRecurso } from '@/components/ComRecurso';
import { Aviso, Botao, Caixa, Campo, CampoTexto, Link, TelaConta } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { ROTULO_PAPEL } from '@/lib/conta/mensagens';
import { useAcao, useRecurso } from '@/lib/useRecurso';
import { t } from '@/lib/idioma';

/** Ninguém tem perfil público sem querer: ele só existe depois que a pessoa salva aqui. */
export default function PerfilPublicoDaConta() {
  const { estado } = useConta();
  const recurso = useRecurso<RespostaMeuPerfil>('/perfis/meu');
  const papel = estado.status === 'logado' ? (estado.perfil?.papel ?? 'aluno') : 'aluno';
  return (
    <TelaConta
      titulo={t('Perfil público')}
      apoio={t('Quem tem conta e abre o seu perfil vê o nome, a apresentação e que você é {papel}. Seu e-mail nunca aparece.', {
        papel: t(ROTULO_PAPEL[papel]).toLowerCase(),
      })}
    >
      <ComRecurso recurso={recurso}>
        {({ perfil }) => <Formulario key={perfil?.id ?? 'novo'} perfil={perfil} aoSalvar={recurso.definir} />}
      </ComRecurso>
    </TelaConta>
  );
}

function Formulario({ perfil, aoSalvar }: { perfil: MeuPerfil | null; aoSalvar: (r: RespostaMeuPerfil) => void }) {
  const { estado } = useConta();
  const { erros, aviso, ocupado, mandar, limparErro } = useAcao();
  const [nome, setNome] = useState(perfil?.nome ?? (estado.status === 'logado' ? (estado.perfil?.nome ?? '') : ''));
  const [apresentacao, setApresentacao] = useState(perfil?.apresentacao ?? '');
  const [visivel, setVisivel] = useState(perfil?.visivel ?? true);
  const [salvo, setSalvo] = useState(false);
  const mudou = () => setSalvo(false);
  return (
    <>
      {perfil?.oculto ? (
        <Aviso
          texto={t('O Maluvya ocultou este perfil. Você pode ajustar o texto e falar com o atendimento para ele voltar a aparecer.')}
        />
      ) : null}
      {aviso ? <Aviso texto={aviso} /> : null}
      <Campo
        testID="perfil-nome"
        rotulo={t('Nome que aparece')}
        value={nome}
        onChangeText={(t) => {
          setNome(t);
          limparErro('nome');
          mudou();
        }}
        erro={erros.nome}
        maxLength={80}
      />
      <CampoTexto
        testID="perfil-apresentacao"
        rotulo={t('Apresentação')}
        value={apresentacao}
        onChangeText={(t) => {
          setApresentacao(t);
          limparErro('apresentacao');
          mudou();
        }}
        erro={erros.apresentacao}
        dica={t('Até 300 caracteres, sem links nem contatos.')}
        maxLength={300}
      />
      <Caixa
        testID="perfil-visivel"
        marcada={visivel}
        onAlternar={() => {
          setVisivel(!visivel);
          mudou();
        }}
      >
        {t('Mostrar meu perfil')}
      </Caixa>
      {salvo ? <Aviso tipo="info" texto={t('Perfil salvo.')} /> : null}
      <Botao
        testID="salvar-perfil"
        rotulo={t('Salvar')}
        ocupado={ocupado}
        onPress={async () => setSalvo(await mandar<RespostaMeuPerfil>('/perfis/salvar', { nome, apresentacao, visivel }, aoSalvar))}
      />
      {perfil?.visivel && !perfil.oculto ? (
        <Link
          testID="ver-meu-perfil"
          rotulo={t('Ver como os outros veem')}
          onPress={() => router.push({ pathname: '/perfil', params: { id: perfil.id } })}
        />
      ) : null}
    </>
  );
}
