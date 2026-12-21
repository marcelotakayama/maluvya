/** Só o código ou o nome do erro vai para o log, nunca a mensagem (pode trazer e-mail ou token). */
export const nomeDoErro = (e: unknown): string =>
  (e as { code?: string } | null)?.code ?? (e instanceof Error ? e.name : 'desconhecido');
