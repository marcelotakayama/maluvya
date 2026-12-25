// Anotações pessoais nas posturas: só quem escreveu vê.

export type RotaAnotacoes = '/anotacoes' | '/anotacoes/salvar';

/** `pose`: slug da postura. Ao salvar, `texto` vazio apaga. */
export type Anotacao = { pose: string; texto: string };

export type RespostaAnotacoes = { anotacoes: Anotacao[] };
