/** O que os buscadores podem ler sem conta: a biblioteca e os textos legais. */
function enderecosAbertos(paginas) {
  const poses = paginas.map((p) => p.replaceAll('\\', '/').match(/^pose\/([a-z0-9-]+)\.html$/)?.[1]).filter(Boolean);
  return ['/posturas', ...poses.sort().map((slug) => `/pose/${slug}`), '/termos', '/privacidade'];
}

/** `site` é o endereço público, sem barra no fim. */
function sitemap(site, paginas) {
  const urls = enderecosAbertos(paginas).map((e) => `  <url><loc>${site}${e}</loc></url>`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

const robots = (site) => `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`;

module.exports = { enderecosAbertos, sitemap, robots };
