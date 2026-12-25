import type { RespostaMeuPerfil, RespostaOk, RespostaPerfilPublico } from '@maluvya/contrato';
import * as perfis from '../../../aplicacao/perfis/index.ts';
import { comConsulta, comEnvio } from './rota.ts';

const meu = (perfil: perfis.MeuPerfil | null) => ({ perfil }) satisfies RespostaMeuPerfil;

/** GET /perfis?id= */
export const ler = comConsulta(perfis.lerPerfil, (perfil) => ({ perfil }) satisfies RespostaPerfilPublico);
export const oMeu = comConsulta(perfis.meuPerfil, meu);
export const salvar = comEnvio(perfis.salvarPerfil, meu);
/** POST /admin/perfis/ocultar { id, oculto } */
export const ocultar = comEnvio(perfis.ocultarPerfil, () => ({ ok: true }) satisfies RespostaOk);
