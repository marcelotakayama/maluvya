import type { Ref } from 'react';

/** O que vai escrito na imagem. Nada de dado pessoal: nem o nome nem o e-mail da pessoa. */
export type DadosDoCartao = {
  /** Postura que ilustra. */ slug: string;
  chamada: string;
  titulo: string;
  linhas: readonly string[];
};
/** `null` = deu certo; senão, o que dizer à pessoa. */
export type Compartilhavel = { compartilhar: () => Promise<string | null> };
export type PropsDoCartao = DadosDoCartao & { ref: Ref<Compartilhavel> };
