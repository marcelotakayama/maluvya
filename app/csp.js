const { createHash } = require('node:crypto');

/** Hash de cada `<script>` embutido no HTML, no formato da CSP. Os que têm `src` ficam de fora. */
function hashesDosScripts(html) {
  const embutidos = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).filter(Boolean);
  return [...new Set(embutidos.map((s) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`))];
}

const origem = (url) => (url ? new URL(url).origin : null);

/** Endereços que a página pode chamar, a partir das variáveis do build. */
function origensDoAmbiente(env) {
  return {
    api: origem(env.EXPO_PUBLIC_CONTA_API_WEB),
    arquivos: origem(env.MALUVYA_ARQUIVOS_URL),
    imagens: origem(env.EXPO_PUBLIC_IMAGENS_URL),
  };
}

/**
 * Só roda script nosso, e a página só fala com a API e com o servidor de arquivos.
 * `style-src` aceita estilo embutido porque o React Native Web cria as folhas de estilo na página.
 */
function politica(hashes, { api, arquivos, imagens }) {
  const lista = (...itens) => itens.filter(Boolean).join(' ');
  return [
    "default-src 'none'",
    `script-src ${lista("'self'", ...hashes)}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    `img-src ${lista("'self'", 'data:', 'blob:', arquivos, imagens)}`,
    `connect-src ${lista("'self'", api, arquivos)}`,
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

/** Troca a linha da CSP no arquivo `_headers`. Sem ela, para o build: a proteção sumiria calada. */
function comPolitica(cabecalhos, csp) {
  if (!/^ *Content-Security-Policy:.*$/m.test(cabecalhos)) throw new Error('_headers sem a linha Content-Security-Policy');
  return cabecalhos.replace(/^( *Content-Security-Policy:).*$/m, (_, nome) => `${nome} ${csp}`);
}

module.exports = { hashesDosScripts, origensDoAmbiente, politica, comPolitica };
