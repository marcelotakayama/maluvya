import type { Armazem } from '../../aplicacao/suporte/portas.ts';

type Opcoes = {
  url: string;
  /** Endereço que o aparelho da pessoa alcança (em produção, o mesmo). */
  urlPublica: string;
  /** Chave secreta: o bucket é privado e não tem policy. */
  chave: string;
  fetch: typeof fetch;
};

const BUCKET = 'anexos';
/** Quanto valem os links para abrir um anexo, em segundos. */
const VALIDADE = 600;

/** Adaptador do Storage do Supabase por REST (`/storage/v1`), sem SDK. */
export function criarArmazem({ url, urlPublica, chave, fetch }: Opcoes): Armazem {
  const chamar = (metodo: string, caminho: string, corpo?: unknown, cabecalhos: Record<string, string> = {}) =>
    fetch(`${url}/storage/v1${caminho}`, {
      method: metodo,
      headers: {
        apikey: chave,
        Authorization: `Bearer ${chave}`,
        ...(corpo !== undefined && { 'Content-Type': 'application/json' }),
        ...cabecalhos,
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: AbortSignal.timeout(15_000),
    });
  const publico = (relativo: string) => `${urlPublica}/storage/v1${relativo}`;

  return {
    async linkDeEnvio(caminho) {
      try {
        const r = await chamar('POST', `/object/upload/sign/${BUCKET}/${caminho}`, {});
        return r.ok ? publico(((await r.json()) as { url: string }).url) : null;
      } catch {
        return null;
      }
    },
    async conferir(caminho, bytes) {
      const r = await chamar('GET', `/object/authenticated/${BUCKET}/${caminho}`, undefined, { Range: `bytes=0-${bytes - 1}` });
      const total = r.headers.get('content-range')?.match(/\/(\d+)$/)?.[1];
      if (r.status !== 206 || !total) {
        await r.body?.cancel();
        return null;
      }
      return { tamanho: Number(total), comeco: new Uint8Array(await r.arrayBuffer()) };
    },
    async links(caminhos) {
      try {
        const r = await chamar('POST', `/object/sign/${BUCKET}`, { expiresIn: VALIDADE, paths: caminhos });
        if (!r.ok) return caminhos.map(() => null);
        const lista = (await r.json()) as { path: string; signedURL: string | null }[];
        const porCaminho = new Map(lista.map((l) => [l.path, l.signedURL]));
        return caminhos.map((c) => {
          const relativo = porCaminho.get(c);
          return relativo ? publico(relativo) : null;
        });
      } catch {
        // Sem os links, a conversa ainda abre; só os anexos ficam indisponíveis.
        return caminhos.map(() => null);
      }
    },
    async apagar(caminhos) {
      return (await chamar('DELETE', `/object/${BUCKET}`, { prefixes: caminhos })).ok;
    },
  };
}
