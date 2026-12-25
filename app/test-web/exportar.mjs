// Gera em dist-teste o site apontando para a API de teste, com a CSP.
import { execSync } from 'node:child_process';
import path from 'node:path';
import { PORTA_API, PORTA_SITE } from './apoio.mjs';

const env = {
  ...process.env,
  EXPO_PUBLIC_CONTA_API_WEB: `http://localhost:${PORTA_API}`,
  EXPO_PUBLIC_SITE_URL: `http://localhost:${PORTA_SITE}`,
  MALUVYA_ARQUIVOS_URL: 'http://127.0.0.1:54321',
  EXPO_PUBLIC_IMAGENS_URL: '',
  CI: '1',
};
const opcoes = { cwd: path.resolve(import.meta.dirname, '..'), env, stdio: 'inherit' };
execSync('npx expo export --platform web --clear --output-dir dist-teste', { ...opcoes, stdio: ['ignore', 'ignore', 'inherit'] });
execSync('node gerar-cabecalhos.js dist-teste', opcoes);
