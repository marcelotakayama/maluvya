// `npm run precommit`: tudo o que precisa passar antes do GitHub. As partes que não dependem uma
// da outra rodam juntas; o ponta a ponta fica por último, sozinho, porque usa o mesmo banco.
import { spawn } from 'node:child_process';

type Parte = { nome: string; script: string };
const JUNTAS: Parte[] = [
  { nome: 'tipos', script: 'typecheck' },
  { nome: 'lint', script: 'lint' },
  { nome: 'formato', script: 'formatar:conferir' },
  { nome: 'testes', script: 'test' },
  { nome: 'banco', script: 'db:test' },
];
const DEPOIS: Parte[] = [{ nome: 'ponta a ponta', script: 'test:e2e' }];

/** Roda e guarda a saída: em paralelo, as linhas se misturariam. Mostra só o que falhou. */
function rodar({ nome, script }: Parte): Promise<boolean> {
  const inicio = Date.now();
  return new Promise((pronto) => {
    // Os nomes são fixos, acima: nada de fora chega ao shell (que no Windows é preciso para o npm).
    const p = spawn(`npm run ${script}`, { shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let saida = '';
    p.stdout.on('data', (b: Buffer) => (saida += b.toString()));
    p.stderr.on('data', (b: Buffer) => (saida += b.toString()));
    p.on('close', (codigo) => {
      const ok = codigo === 0;
      console.log(`${ok ? 'ok    ' : 'FALHOU'} ${nome} (${Math.round((Date.now() - inicio) / 1000)} s)`);
      if (!ok) console.log(`\n${saida}\n`);
      pronto(ok);
    });
  });
}

const primeiras = await Promise.all(JUNTAS.map(rodar));
const ultimas = primeiras.every(Boolean) ? await Promise.all(DEPOIS.map(rodar)) : [false];
process.exitCode = ultimas.every(Boolean) ? 0 : 1;
