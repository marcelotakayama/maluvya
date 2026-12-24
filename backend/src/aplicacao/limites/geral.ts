/**
 * Limite geral por chave (IP), em memória: um freio barato para todas as rotas, sem ir ao banco
 * a cada pedido. Com várias instâncias, cada uma conta a sua parte. As rotas de senha e código
 * têm além deste o limite do banco, que vale para todas as instâncias.
 */
export function criarLimiteGeral(limite: number, janelaMs: number, agora: () => number = Date.now): (chave: string) => boolean {
  let contagem = new Map<string, number>();
  let fim = agora() + janelaMs;
  return (chave) => {
    // Janela fixa e igual para todos: ao virar, a memória inteira é devolvida de uma vez.
    if (agora() >= fim) {
      contagem = new Map();
      fim = agora() + janelaMs;
    }
    const usados = (contagem.get(chave) ?? 0) + 1;
    contagem.set(chave, usados);
    return usados <= limite;
  };
}
