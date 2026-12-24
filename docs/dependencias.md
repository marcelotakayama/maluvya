# Dependências: alertas aceitos

A CI falha se a API (`backend/`), o que fica exposto na internet, tiver alerta alto ou crítico. O Dependabot
abre um PR por semana. O que resta no `npm audit` foi analisado em 24/12/2026:

| Pacote | De onde vem | Por que não afeta |
|---|---|---|
| `css-select`, `domutils` e relacionados | `react-native-svg` | Só são usados ao ler SVG com CSS (`SvgCss`, `SvgXml`). O app usa só as formas básicas, com ícones nossos |
| `minimatch` | `expo` > `@expo/fingerprint` | Ferramenta de build: roda no nosso computador, sobre os nossos arquivos |

Não use `npm audit fix --force`: ele troca a versão do Expo. Estes alertas saem ao subir o SDK (`npx expo install --fix`).
Se um dia o app passar a mostrar SVG vindo de fora, esta análise deixa de valer.
