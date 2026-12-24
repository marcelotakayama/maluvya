// Ponto de entrada do serviço: `npm run backend` (dev) ou `node src/principal/main.ts`.
// Coberto pelo ponta a ponta (e2e/), que sobe este arquivo como processo.
import postgres from 'postgres';
import { criarObservador } from '../adaptadores/entrada/http/observacao.ts';
import { ROTAS } from '../adaptadores/entrada/http/roteador.ts';
import { criarServidor } from '../adaptadores/entrada/http/servidor.ts';
import { criarAlerta } from '../adaptadores/saida/alerta.ts';
import { opcoesDoBanco } from '../adaptadores/saida/postgres/conexao.ts';
import { criarApi, criarLimpeza } from './app.ts';
import { lerConfig } from './config.ts';

const config = lerConfig(process.env);
const sql = postgres(config.dbUrl, opcoesDoBanco(config.dbUrl, config.dbCa, 10));
const alertar = config.alertaUrl ? criarAlerta({ url: config.alertaUrl, fetch }) : undefined;
const observador = criarObservador({
  escrever: (linha) => process.stdout.write(`${linha}\n`),
  rotas: new Set(Object.keys(ROTAS)),
  aoFalhar: (rota, pedido) => void alertar?.(rota, pedido),
});
observador.assumirConsole(console);
const servidor = criarServidor(criarApi(config, { sql, fetch }), observador);

servidor.listen(config.porta, () => {
  const endereco = servidor.address();
  const p = typeof endereco === 'object' && endereco ? endereco.port : config.porta;
  process.stdout.write(`maluvya-api ouvindo na porta ${p}\n`);
});

// Repetir em mais de uma instância não faz mal: apagar o que já saiu dá no mesmo.
const limpar = criarLimpeza(config, { sql, fetch });
void limpar();
setInterval(() => void limpar(), 10 * 60_000).unref();

/** Para de aceitar conexões, termina as que estão em curso e fecha o pool. */
function encerrar() {
  // Conexão presa não segura o desligamento: a hospedagem mataria o processo de qualquer jeito.
  setTimeout(() => process.exit(1), 10_000).unref();
  servidor.close(() => {
    sql.end().then(
      () => process.exit(0),
      () => process.exit(1),
    );
  });
}
process.on('SIGTERM', encerrar);
process.on('SIGINT', encerrar);
