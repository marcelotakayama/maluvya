import { useEffect, useImperativeHandle, useRef } from 'react';
import { t } from '@/lib/idioma';
import { reservaImagem } from '@/lib/imagens';
import { ARROBA } from '@/lib/redes';
import { paletas } from '@/theme/paleta';
import { fonte } from '@/theme/tokens';
import type { DadosDoCartao, PropsDoCartao } from './tipos';

const L = 1080;
const A = 1350;
const cor = paletas.claro;

/** Quebra o texto em até `max` linhas que cabem na largura. */
function quebrar(c: CanvasRenderingContext2D, texto: string, largura: number, max: number): string[] {
  const linhas: string[] = [];
  let atual = '';
  for (const palavra of texto.split(/\s+/)) {
    const com = atual ? `${atual} ${palavra}` : palavra;
    if (!atual || c.measureText(com).width <= largura) atual = com;
    else {
      linhas.push(atual);
      atual = palavra;
    }
  }
  linhas.push(atual);
  if (linhas.length <= max) return linhas;
  return [...linhas.slice(0, max - 1), `${linhas[max - 1]}…`];
}

async function carregar(slug: string): Promise<HTMLImageElement | null> {
  // Sempre a cópia do próprio site: imagem de outro endereço travaria a exportação.
  const fonteDaImagem: unknown = reservaImagem(slug, 'full');
  const uri = fonteDaImagem && typeof fonteDaImagem === 'object' && 'uri' in fonteDaImagem ? String(fonteDaImagem.uri) : null;
  if (!uri) return null;
  const img = new Image();
  img.src = uri;
  await img.decode();
  return img;
}

function escrever(c: CanvasRenderingContext2D, d: DadosDoCartao, img: HTMLImageElement | null) {
  c.fillStyle = cor.agua;
  c.fillRect(0, 0, L, A);
  c.fillStyle = cor.sombra;
  c.beginPath();
  c.roundRect(76, 76, L - 136, A - 136, 56);
  c.fill();
  c.fillStyle = cor.papel;
  c.strokeStyle = cor.borda;
  c.lineWidth = 6;
  c.beginPath();
  c.roundRect(60, 60, L - 136, A - 136, 56);
  c.fill();
  c.stroke();
  const meio = 60 + (L - 136) / 2;
  c.textAlign = 'center';
  c.fillStyle = cor.acao;
  c.font = `46px ${fonte.negrito}`;
  c.fillText(d.chamada, meio, 160);
  if (img) c.drawImage(img, meio - 310, 190, 620, 620);
  c.fillStyle = cor.contorno;
  c.font = `68px ${fonte.nome}`;
  let y = 890;
  for (const linha of quebrar(c, d.titulo, L - 260, 2)) {
    c.fillText(linha, meio, y);
    y += 78;
  }
  c.font = `42px ${fonte.texto}`;
  for (const linha of d.linhas) {
    c.fillText(linha, meio, y);
    y += 60;
  }
  c.font = `40px ${fonte.negrito}`;
  c.fillText(`Maluvya · ${ARROBA}`, meio, A - 130);
}

/** Web: a imagem é desenhada num canvas, que também é a prévia. No celular: CartaoDaPratica.native.tsx. */
export function CartaoDaPratica({ ref, ...dados }: PropsDoCartao) {
  const tela = useRef<HTMLCanvasElement>(null);
  const { slug, chamada, titulo, linhas } = dados;
  const texto = linhas.join('\n');
  useEffect(() => {
    let vivo = true;
    void (async () => {
      const fontes = [fonte.nome, fonte.negrito, fonte.texto].map((f) => document.fonts.load(`40px ${f}`));
      const [img] = await Promise.all([carregar(slug).catch(() => null), ...fontes]);
      const c = tela.current?.getContext('2d');
      if (vivo && c) {
        escrever(c, { slug, chamada, titulo, linhas: texto.split('\n') }, img);
        tela.current?.setAttribute('data-pronto', 'sim');
      }
    })();
    return () => {
      vivo = false;
    };
  }, [slug, chamada, titulo, texto]);

  useImperativeHandle(ref, () => ({
    async compartilhar() {
      const blob = await new Promise<Blob | null>((ok) => tela.current?.toBlob(ok, 'image/png'));
      if (!blob) return t('Não foi possível criar a imagem. Tente de novo.');
      const arquivo = new File([blob], 'maluvya.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [arquivo] })) {
        try {
          await navigator.share({ files: [arquivo] });
          return null;
        } catch (e) {
          // Fechou a janela de compartilhar: não é erro. Se o navegador recusou, a imagem é baixada.
          if ((e as Error).name === 'AbortError') return null;
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = arquivo.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return t('Imagem baixada.');
    },
  }));

  return (
    <canvas
      ref={tela}
      width={L}
      height={A}
      role="img"
      aria-label={[chamada, titulo, ...linhas].join('. ')}
      data-testid="cartao-da-pratica"
      style={{ width: '100%', maxWidth: 320, aspectRatio: `${L} / ${A}`, alignSelf: 'center', borderRadius: 16 }}
    />
  );
}
