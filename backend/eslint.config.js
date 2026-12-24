// Lint do backend: regras recomendadas do typescript-eslint, as que protegem o padrão do
// projeto (sem `any`, sem promessa solta, sem console.log esquecido) e a regra de
// dependência da arquitetura limpa: cada camada só importa as de dentro.
//
//   dominio      <- aplicacao <- adaptadores <- principal
//   (puro)          (casos de uso, portas)       (composição)
import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';

const proibir = (...grupos) => ({
  'no-restricted-imports': ['error', { patterns: grupos.map(([group, message]) => ({ group, message })) }],
});

const FORA_DO_DOMINIO = [
  ['**/aplicacao/**', '**/adaptadores/**', '**/principal/**'],
  'O domínio é puro: não importa aplicação, adaptadores nem composição.',
];
const INFRA = [['postgres', 'node:*', '@maluvya/contrato'], 'Só adaptadores falam com banco, Node ou o formato da API.'];

export default [
  { ignores: ['node_modules/**'] },
  ...tsPlugin.configs['flat/recommended'],
  {
    files: ['**/*.ts'],
    languageOptions: { parser: tsParser, parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': ['error', { allow: ['error', 'warn'] }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
    },
  },
  { files: ['src/dominio/**/*.ts'], rules: proibir(FORA_DO_DOMINIO, INFRA) },
  {
    files: ['src/aplicacao/**/*.ts'],
    rules: proibir([['**/adaptadores/**', '**/principal/**'], 'A aplicação conhece só o domínio e as próprias portas.'], INFRA),
  },
  {
    files: ['src/adaptadores/entrada/**/*.ts'],
    rules: proibir([['**/principal/**', '**/adaptadores/saida/**'], 'Adaptador de entrada chama casos de uso, nunca a saída direto.']),
  },
  {
    files: ['src/adaptadores/saida/**/*.ts'],
    rules: proibir([['**/principal/**', '**/adaptadores/entrada/**'], 'Adaptador de saída implementa uma porta e não conhece a entrada.']),
  },
  {
    // Nos testes, describe/it são chamadas que o node:test aguarda sozinho.
    files: ['test/**/*.ts', 'e2e/**/*.ts'],
    rules: { '@typescript-eslint/no-floating-promises': 'off' },
  },
];
