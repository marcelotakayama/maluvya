import { falha, ok, type Resultado } from '../../../dominio/compartilhado/resultado.ts';

/** Maior corpo aceito: os formulários têm poucos campos curtos. */
export const MAX_CORPO = 8 * 1024;

export type ErroCorpo = 'invalido' | 'grande';

/** Lê até `max` bytes; acima disso para de ler (Content-Length mentiroso ou ausente). */
async function lerAteOLimite(req: Request, max: number): Promise<Uint8Array | null> {
  if (!req.body) return new Uint8Array();
  const leitor = req.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      try {
        await leitor.cancel();
      } catch {
        // já fechado: nada a fazer
      }
      return null;
    }
    partes.push(value);
  }
  const saida = new Uint8Array(total);
  let i = 0;
  for (const p of partes) {
    saida.set(p, i);
    i += p.byteLength;
  }
  return saida;
}

/**
 * Corpo JSON de um POST. Exigir `application/json` força o preflight do CORS em
 * chamadas de outra origem (parte da defesa contra CSRF).
 */
export async function lerJson(req: Request, max = MAX_CORPO): Promise<Resultado<unknown, ErroCorpo>> {
  if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) return falha('invalido');
  if (Number(req.headers.get('content-length') ?? 0) > max) return falha('grande');
  try {
    const bytes = await lerAteOLimite(req, max);
    if (!bytes) return falha('grande');
    return ok(JSON.parse(new TextDecoder().decode(bytes)) as unknown);
  } catch {
    // JSON ruim, ou a conexão de quem mandava caiu no meio: nenhum dos dois é erro nosso.
    return falha('invalido');
  }
}
