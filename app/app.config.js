const { ehProducao, problemasDeProducao } = require('./producao');

/** A configuração mora no app.json; aqui só se recusa um build de produção mal configurado. */
module.exports = ({ config }) => {
  const erros = ehProducao(process.env) ? problemasDeProducao(process.env) : [];
  if (erros.length) throw new Error(`Build de produção recusado:\n- ${erros.join('\n- ')}`);
  return config;
};
