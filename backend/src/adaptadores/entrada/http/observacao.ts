import { AsyncLocalStorage } from 'node:async_hooks';
import { nomeDoErro } from '../../../aplicacao/log.ts';

// Log em JSON, uma linha por acontecimento, com o número do pedido em todas as linhas dele.
// Nunca leva dado pessoal: nem corpo, nem parâmetros da URL (a busca do painel tem e-mail),
// nem IP, nem quem pediu.

/** Cabeçalho da resposta com o número do pedido, para achar no log o que alguém relatou. */
export const CABECALHO_PEDIDO = 'X-Pedido-Id';

type Linha = Record<string, unknown>;
export type Observador = {
  /** Roda o pedido; tudo o que for escrito no log durante ele leva o mesmo número. */
  acompanhar(metodo: string, caminho: string, fazer: () => Promise<Response>): Promise<Response>;
  /** Troca `console.error` e `console.warn` pelas linhas em JSON. Devolve como desfazer. */
  assumirConsole(alvo: Pick<Console, 'error' | 'warn'>): () => void;
};

type Opcoes = {
  escrever: (linha: string) => void;
  /** Rotas que existem. Outro caminho vira "desconhecida": pode ter qualquer coisa escrita. */
  rotas: ReadonlySet<string>;
  /** Avisado a cada resposta 5xx. */
  aoFalhar?: (rota: string, pedido: string) => void;
  agora?: () => number;
};

export function criarObservador({ escrever, rotas, aoFalhar, agora = Date.now }: Opcoes): Observador {
  const atual = new AsyncLocalStorage<string>();
  const linha = (nivel: 'info' | 'aviso' | 'erro', dados: Linha) =>
    escrever(JSON.stringify({ em: new Date(agora()).toISOString(), nivel, pedido: atual.getStore(), ...dados }));

  return {
    acompanhar(metodo, caminho, fazer) {
      const pedido = crypto.randomUUID();
      return atual.run(pedido, async () => {
        const inicio = agora();
        const rota = rotas.has(caminho) ? caminho : 'desconhecida';
        const r = await fazer();
        r.headers.set(CABECALHO_PEDIDO, pedido);
        // A hospedagem pergunta /saude o tempo todo: só interessa quando falha.
        if (rota !== '/saude' || r.status >= 500)
          linha(r.status >= 500 ? 'erro' : 'info', { rota, metodo, status: r.status, ms: agora() - inicio });
        if (r.status >= 500) aoFalhar?.(rota, pedido);
        return r;
      });
    },
    assumirConsole(alvo) {
      const antes = { error: alvo.error, warn: alvo.warn };
      const como =
        (nivel: 'aviso' | 'erro') =>
        (mensagem: unknown, ...detalhes: unknown[]) =>
          linha(nivel, {
            mensagem: String(mensagem),
            ...(detalhes.length && { detalhe: detalhes.map((d) => (d instanceof Error ? nomeDoErro(d) : d)) }),
          });
      alvo.error = como('erro');
      alvo.warn = como('aviso');
      return () => Object.assign(alvo, antes);
    },
  };
}
