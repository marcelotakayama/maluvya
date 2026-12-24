// `npm run papel -- <email> <papel>`: define o papel de uma conta direto no banco.
import { executarPapel } from '../adaptadores/entrada/cli/papel.ts';
import { rodarComando } from './cli.ts';

await rodarComando(executarPapel);
