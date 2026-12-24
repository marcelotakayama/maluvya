// API pública do contexto de contas.
export type * from '../../dominio/contas/tipos.ts';
export type * from './portas.ts';
export { dadosDaConta, type ContaLogada, type DadosDaConta } from './comum.ts';
export * from './acesso.ts';
export * from './gestao.ts';
export * from './duas-etapas.ts';
