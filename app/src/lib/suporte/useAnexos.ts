import type { RespostaAnexo } from '@maluvya/contrato';
import { getDocumentAsync, type DocumentPickerAsset } from 'expo-document-picker';
import { useState } from 'react';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO } from '@/lib/conta/mensagens';
import { novoId } from '@/lib/novoId';
import { enviarArquivo } from './enviarArquivo';
import { t } from '@/lib/idioma';

export type AnexoEscolhido = {
  chave: string;
  nome: string;
  tamanho: number;
  status: 'enviando' | 'pronto' | 'erro';
  id?: string;
  erro?: string;
};

/** Arquivos de uma mensagem ainda não enviada. Cada um sobe assim que é escolhido. */
export function useAnexos() {
  const { chamar } = useConta();
  const [lista, setLista] = useState<AnexoEscolhido[]>([]);
  const mudar = (chave: string, m: Partial<AnexoEscolhido>) => setLista((l) => l.map((a) => (a.chave === chave ? { ...a, ...m } : a)));

  async function subir(chave: string, a: DocumentPickerAsset) {
    const tipo = a.mimeType ?? '';
    const r = await chamar<RespostaAnexo>('/suporte/anexos', { nome: a.name, tipo, tamanho: a.size ?? 0 });
    if (!r.ok) return mudar(chave, { status: 'erro', erro: r.campos ? Object.values(r.campos)[0] : t(MENSAGEM_ERRO[r.erro]) });
    if (await enviarArquivo(a, tipo, r.dados.url)) mudar(chave, { status: 'pronto', id: r.dados.id });
    else mudar(chave, { status: 'erro', erro: t('O envio falhou. Remova e tente de novo.') });
  }

  async function escolher() {
    const r = await getDocumentAsync({ type: ['image/*', 'video/*', 'application/pdf'], multiple: true });
    if (r.canceled) return;
    const novos = r.assets.map((arquivo) => ({ arquivo, chave: novoId() }));
    setLista((l) => [
      ...l,
      ...novos.map(({ arquivo, chave }) => ({ chave, nome: arquivo.name, tamanho: arquivo.size ?? 0, status: 'enviando' as const })),
    ]);
    await Promise.all(novos.map(({ arquivo, chave }) => subir(chave, arquivo)));
  }

  return {
    lista,
    escolher,
    remover: (chave: string) => setLista((l) => l.filter((a) => a.chave !== chave)),
    limpar: () => setLista([]),
    enviando: lista.some((a) => a.status === 'enviando'),
    ids: lista.flatMap((a) => (a.id ? [a.id] : [])),
  };
}
export type Anexos = ReturnType<typeof useAnexos>;
