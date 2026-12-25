import type { RespostaPublicacao, RespostaPublicacoes } from '@maluvya/contrato';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ComRecurso } from '@/components/ComRecurso';
import { ComDuasEtapas } from '@/components/conta/ComDuasEtapas';
import { Botao, TelaConta } from '@/components/conta/Formulario';
import { Editor, type Rascunho } from '@/components/sequencias/Editor';
import { ComSequencia } from '@/components/sequencias/TelaSequencia';
import { useConta } from '@/lib/conta/ContaProvider';
import { novoId } from '@/lib/novoId';
import { useRecurso } from '@/lib/useRecurso';
import { t } from '@/lib/idioma';

/** `id`: editar uma publicação. `de`: começar de uma sequência da pessoa. Sem nada: do zero. */
export default function EditarPublicacao() {
  const { estado } = useConta();
  const semFator = estado.status === 'logado' && estado.perfil?.papel === 'admin' && estado.duasEtapas !== 'confirmado';
  const { id, de } = useLocalSearchParams<{ id?: string; de?: string }>();
  if (semFator) {
    return (
      <TelaConta titulo={t('Publicação')}>
        <ComDuasEtapas>{() => null}</ComDuasEtapas>
      </TelaConta>
    );
  }
  if (id) return <Existente id={id} />;
  if (de) return <ComSequencia id={de}>{(s) => <Formulario key={s.id} original={s} />}</ComSequencia>;
  return <Formulario />;
}

function Existente({ id }: { id: string }) {
  const minhas = useRecurso<RespostaPublicacoes>('/publicacoes/minhas');
  const p = minhas.dados?.publicacoes.find((x) => x.id === id);
  if (p) return <Formulario key={id} id={id} original={p} mensagem={p.mensagem} />;
  return (
    <TelaConta titulo={t('Publicação')}>
      <ComRecurso recurso={minhas}>
        {() => <Botao rotulo={t('Não encontrada. Ver publicações')} onPress={() => router.dismissTo('/publicacoes')} />}
      </ComRecurso>
    </TelaConta>
  );
}

function Formulario({
  id,
  original,
  mensagem,
}: {
  id?: string;
  original?: Omit<Rascunho, 'descricao'> & { descricao?: string };
  mensagem?: string | null;
}) {
  const { estado, chamar } = useConta();
  const admin = estado.status === 'logado' && estado.perfil?.papel === 'admin';
  const [chave] = useState(() => id ?? novoId());
  const nota = mensagem
    ? t('Mensagem do Maluvya: {mensagem}', { mensagem })
    : admin
      ? undefined
      : t('Seu nome aparece como autor. A sequência entra no ar depois de aprovada.');
  return (
    <Editor
      titulo={id ? t('Editar publicação') : t('Nova publicação')}
      original={original}
      comDescricao
      nota={nota}
      rotuloSalvar={admin ? t('Publicar') : t('Enviar para aprovação')}
      salvar={(r) => chamar<RespostaPublicacao>('/publicacoes/enviar', { id: chave, ...r })}
      aoSalvar={() => router.dismissTo('/publicacoes')}
      semVolta="/publicacoes"
    />
  );
}
