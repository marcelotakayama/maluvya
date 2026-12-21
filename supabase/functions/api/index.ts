// Edge Function `api`: só a casca Deno. Toda regra mora em ../_backend (testada no Node).
// Rotas em _backend/src/http/roteador.ts; peças montadas em _backend/src/app.ts.
import postgres from 'postgres';
import { criarApi } from '../_backend/src/app.ts';

// Conexão direta com o Postgres (o papel de cada consulta é trocado em _backend/src/infra/banco.ts).
// prepare: false porque, na produção, a conexão passa pelo pooler em modo transação.
const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 3, prepare: false, idle_timeout: 20 });

Deno.serve(criarApi(Deno.env.toObject(), { sql, fetch }));
