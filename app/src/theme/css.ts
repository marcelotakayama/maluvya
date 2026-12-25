import { nomesDasCores, paletas, type Tema } from './paleta';

const variaveis = (tema: Tema) => nomesDasCores.map((n) => `--${n}:${paletas[tema][n]}`).join(';');

/** Vai no HTML: as cores já estão certas antes de qualquer script. A escolha da pessoa fica em `data-tema`. */
export const cssDoTema = [
  `:root{color-scheme:light;${variaveis('claro')}}`,
  `@media (prefers-color-scheme:dark){:root:not([data-tema=claro]){color-scheme:dark;${variaveis('escuro')}}}`,
  `:root[data-tema=escuro]{color-scheme:dark;${variaveis('escuro')}}`,
  'body{background-color:var(--papel)}',
].join('');

/** Antes da primeira pintura, para a página não piscar no tema errado. Só aceita os dois valores que existem. */
export const scriptDoTema =
  "try{var t=localStorage.getItem('maluvya:tema');if(t==='claro'||t==='escuro')document.documentElement.dataset.tema=t}catch(e){}";
