// `npm run duas-etapas:remover -- <email>`: para quem perdeu o aplicativo autenticador.
import { executarRemocao } from '../adaptadores/entrada/cli/duas-etapas.ts';
import { rodarComando } from './cli.ts';

await rodarComando(executarRemocao);
