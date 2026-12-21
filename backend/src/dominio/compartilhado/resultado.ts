/**
 * Resultado de uma operação que pode falhar por regra de negócio, no espírito do
 * `{:ok, valor}` / `{:error, motivo}` do Elixir. Regra de negócio nunca usa `throw`:
 * exceção fica para o que é de fato inesperado (banco fora do ar, bug).
 */
export type Resultado<T, E> = { ok: true; valor: T } | { ok: false; erro: E };

export const ok = <T>(valor: T): { ok: true; valor: T } => ({ ok: true, valor });

export const falha = <E>(erro: E): { ok: false; erro: E } => ({ ok: false, erro });
