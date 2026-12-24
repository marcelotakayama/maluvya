import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import sharp, { type Sharp } from 'sharp';

export async function sha256Arquivo(arquivo: string): Promise<string> {
  return createHash('sha256')
    .update(await readFile(arquivo))
    .digest('hex');
}

/**
 * Gera o "adesivo recortado" em WebP: redimensiona o PNG transparente e aplica uma
 * borda branca ao redor da silhueta (dilatação do canal alfa por blur + threshold).
 * Vãos pequenos entre braços e tronco ficam brancos, como num sticker de verdade.
 */
export async function gerarAdesivo(png: string, lado: number, borda: number): Promise<Buffer> {
  const arte = await sharp(png)
    .ensureAlpha()
    .resize(lado - borda * 2, lado - borda * 2, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({ top: borda, bottom: borda, left: borda, right: borda, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  // Cada etapa é materializada em buffer cru de 1 canal: o sharp reordena operações dentro
  // de um pipeline, e um blur sobre 1 canal sai em sRGB (3 canais) sem o toColourspace('b-w').
  const raw = { raw: { width: lado, height: lado, channels: 1 as const } };
  const umCanal = (img: Sharp) => img.toColourspace('b-w').extractChannel(0).raw().toBuffer();
  const alfa = await umCanal(sharp(arte).extractChannel('alpha'));
  // Blur gaussiano + limiar baixo ≈ dilatação de ~`borda` px.
  const dilatado = await umCanal(sharp(alfa, raw).blur(borda * 0.75));
  const limiarizado = await umCanal(sharp(dilatado, raw).threshold(3));
  const alphaDilatado = await umCanal(sharp(limiarizado, raw).blur(0.7)); // antisserrilhado

  const fundoBranco = await sharp({
    create: { width: lado, height: lado, channels: 3, background: '#ffffff' },
  })
    .joinChannel(alphaDilatado, raw)
    .png()
    .toBuffer();

  return sharp(fundoBranco)
    .composite([{ input: arte }])
    .webp({ quality: 86, alphaQuality: 90, effort: 6 })
    .toBuffer();
}

/** Hash perceptual (dHash 64 bits) sobre fundo branco, para achar ilustrações parecidas. */
export async function dhash(png: string): Promise<bigint> {
  const { data } = await sharp(png)
    .flatten({ background: '#ffffff' })
    .grayscale()
    .resize(9, 8, { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  let h = 0n;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const a = data[y * 9 + x] ?? 0;
      const b = data[y * 9 + x + 1] ?? 0;
      h = (h << 1n) | (a > b ? 1n : 0n);
    }
  }
  return h;
}

export function distanciaHamming(a: bigint, b: bigint): number {
  let x = a ^ b;
  let n = 0;
  while (x) {
    n += Number(x & 1n);
    x >>= 1n;
  }
  return n;
}
