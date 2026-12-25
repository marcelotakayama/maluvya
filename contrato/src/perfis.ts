// Perfil público: o que cada pessoa escolhe mostrar para quem tem conta.
import type { Papel } from './contas.ts';

export type RotaPerfis = '/perfis' | '/perfis/meu' | '/perfis/salvar';

/** `oculto`: só um admin chega a ver um perfil oculto. */
export type PerfilPublico = { id: string; nome: string; apresentacao: string; papel: Papel; oculto: boolean };

export type PedidoPerfilPublico = { nome: string; apresentacao: string; visivel: boolean };

/** `oculto`: um admin tirou do ar. */
export type MeuPerfil = PedidoPerfilPublico & { id: string; oculto: boolean };

export type RespostaPerfilPublico = { perfil: PerfilPublico };

/** null: a pessoa ainda não criou o dela. */
export type RespostaMeuPerfil = { perfil: MeuPerfil | null };

export type PedidoOcultarPerfil = { id: string; oculto: boolean };
