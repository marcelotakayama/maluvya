/**
 * Confere as variáveis que vão gravadas dentro do app. Um build de produção com o endereço do
 * PC (.env.local) ou sem contato legal só seria descoberto depois de publicado.
 */
function problemasDeProducao(env) {
  const erros = [];
  for (const nome of ['EXPO_PUBLIC_CONTA_API', 'EXPO_PUBLIC_CONTA_API_WEB', 'EXPO_PUBLIC_SITE_URL']) {
    const v = env[nome] ?? '';
    if (!v.startsWith('https://') || !URL.canParse(v)) erros.push(`${nome} precisa ser um endereço https://`);
  }
  if (env.EXPO_PUBLIC_IMAGENS_URL && !env.EXPO_PUBLIC_IMAGENS_URL.startsWith('https://')) {
    erros.push('EXPO_PUBLIC_IMAGENS_URL precisa ser https:// ou ficar vazia');
  }
  if (!/^\S+@\S+\.\S+$/.test(env.EXPO_PUBLIC_CONTATO_EMAIL ?? ''))
    erros.push('EXPO_PUBLIC_CONTATO_EMAIL precisa ser o e-mail público de contato');
  return erros;
}

/** Produção: perfil `production` do EAS ou MALUVYA_PRODUCAO=1 (export da web). */
const ehProducao = (env) => env.EAS_BUILD_PROFILE === 'production' || env.MALUVYA_PRODUCAO === '1';

module.exports = { problemasDeProducao, ehProducao };
