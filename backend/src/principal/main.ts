// Ponto de entrada do serviço: `npm run backend` (dev) ou `node src/principal/main.ts`.
// Coberto pelo ponta a ponta (e2e/), que sobe este arquivo como processo.
import postgres from 'postgres';
import { criarServidor } from '../adaptadores/entrada/http/servidor.ts';
import { criarApi } from './app.ts';
import { lerConfig } from './config.ts';

const config = lerConfig(process.env);
const sql = postgres(config.dbUrl, { max: 10, idle_timeout: 20, onnotice: () => {} });
const servidor = criarServidor(criarApi(config, { sql, fetch }));

servidor.listen(config.porta, () => {
  const endereco = servidor.address();
  const p = typeof endereco === 'object' && endereco ? endereco.port : config.porta;
  process.stdout.write(`maluvya-api ouvindo na porta ${p}\n`);
});

/** Para de aceitar conexões, termina as que estão em curso e fecha o pool. */
function encerrar() {
  servidor.close(() => {
    sql.end().then(
      () => process.exit(0),
      () => process.exit(1),
    );
  });
}
process.on('SIGTERM', encerrar);
process.on('SIGINT', encerrar);
