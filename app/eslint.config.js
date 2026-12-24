// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'dist-teste/*'],
  },
  {
    // Front e back separados: o app só conhece o contrato da API (tipos), nunca o backend.
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@maluvya/backend', '@maluvya/backend/*', '**/backend/**'],
              message: 'O app fala com o backend só pela API (tipos em @maluvya/contrato).',
            },
          ],
        },
      ],
    },
  },
]);
