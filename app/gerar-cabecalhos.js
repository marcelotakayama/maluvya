// Depois do `expo export`: grava em dist/_headers a CSP com o hash dos scripts daquele build e,
// com EXPO_PUBLIC_SITE_URL, o sitemap.xml e o robots.txt.
// Roda por `npm run exportar:web`.
const fs = require('node:fs');
const path = require('node:path');
const { comPolitica, hashesDosScripts, origensDoAmbiente, politica } = require('./csp');
const { ehProducao } = require('./producao');
const { robots, sitemap } = require('./sitemap');

const dist = path.join(__dirname, process.argv[2] ?? 'dist');
const origens = origensDoAmbiente(process.env);
if (!origens.api || (ehProducao(process.env) && !origens.arquivos)) {
  throw new Error('Defina EXPO_PUBLIC_CONTA_API_WEB e MALUVYA_ARQUIVOS_URL (o endereço do Supabase, de onde vêm os anexos).');
}
const paginas = fs.readdirSync(dist, { recursive: true }).filter((f) => f.endsWith('.html'));
const hashes = [...new Set(paginas.flatMap((f) => hashesDosScripts(fs.readFileSync(path.join(dist, f), 'utf8'))))];
const arquivo = path.join(dist, '_headers');
fs.writeFileSync(arquivo, comPolitica(fs.readFileSync(arquivo, 'utf8'), politica(hashes, origens)));
const site = (process.env.EXPO_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');
if (site) {
  fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap(site, paginas));
  fs.writeFileSync(path.join(dist, 'robots.txt'), robots(site));
}
console.log(`CSP gravada em ${path.basename(dist)}/_headers: ${paginas.length} páginas, ${hashes.length} script(s) embutido(s).`);
