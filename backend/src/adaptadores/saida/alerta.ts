/**
 * Aviso de erro 5xx num canal de quem cuida do serviço (webhook do Slack, Discord ou parecido).
 * Junta os erros: no máximo um aviso por intervalo, com a conta dos que ficaram de fora, para uma
 * queda do banco não virar centenas de mensagens. Só leva a rota e o número do pedido.
 */
export function criarAlerta(o: {
  url: string;
  fetch: typeof fetch;
  intervaloMs?: number;
  agora?: () => number;
}): (rota: string, pedido: string) => Promise<void> {
  const { url, intervaloMs = 5 * 60_000, agora = Date.now } = o;
  let ultimo = -Infinity;
  let calados = 0;
  return async (rota, pedido) => {
    if (agora() - ultimo < intervaloMs) {
      calados++;
      return;
    }
    ultimo = agora();
    const mais = calados ? ` Outros ${calados} erros desde o último aviso.` : '';
    calados = 0;
    const texto = `Maluvya: erro na API em ${rota}. Pedido ${pedido}.${mais}`;
    try {
      // `text` é o campo do Slack; `content`, o do Discord.
      const r = await o.fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: texto, content: texto }),
        signal: AbortSignal.timeout(5000),
      });
      if (!r.ok) console.warn('alerta: o canal recusou o aviso', r.status);
    } catch {
      console.warn('alerta: o canal não respondeu');
    }
  };
}
