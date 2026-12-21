import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { armazenamentoSeguro } from './armazenamento';
import { configNativa } from './config';
import { fetchComPrazo } from './rede';

// O polyfill de URL só serve ao React Native; na web ele trocaria o URL do navegador.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- import condicional por plataforma
if (Platform.OS !== 'web') require('react-native-url-polyfill/auto');

let cliente: SupabaseClient | null = null;

/**
 * Cliente do Supabase, só no nativo (Android). A web não tem cliente: tudo
 * passa pelo BFF, para o token não ficar ao alcance do JS da página.
 * A chave publicável é pública por natureza; quem protege os dados é a RLS.
 */
export function supabaseNativo(): SupabaseClient | null {
  if (!configNativa) return null;
  if (!cliente) {
    cliente = createClient(configNativa.url, configNativa.chave, {
      auth: {
        storage: armazenamentoSeguro,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
      global: { fetch: fetchComPrazo },
    });
    // Renova a sessão só com o app em primeiro plano.
    const c = cliente;
    AppState.addEventListener('change', (estado) => {
      if (estado === 'active') c.auth.startAutoRefresh();
      else c.auth.stopAutoRefresh();
    });
  }
  return cliente;
}
