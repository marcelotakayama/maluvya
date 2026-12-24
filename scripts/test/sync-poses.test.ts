// O sync de ponta a ponta, num vault de mentira numa pasta temporária. A regra que mais importa:
// pose não revisada nunca chega ao app.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import sharp from 'sharp';

const pastas: string[] = [];
after(() => Promise.all(pastas.map((p) => rm(p, { recursive: true, force: true }))));

type Nota = { revisado?: boolean; slug: string; imagem?: string; extra?: string; corpo?: string; semCampo?: string };

const nota = (
  nome: string,
  { revisado, slug, imagem = `${slug}.png`, extra = '', corpo = '## Execução\n1. Respire.\n', semCampo }: Nota,
) => {
  const campos = [
    ...(revisado === undefined ? [] : [`revisado: ${revisado}`]),
    `slug: ${slug}`,
    `nome: ${nome}`,
    'musculos: [gluteos]',
    'regiao: [quadril]',
    'tipo: [alongamento]',
    'posicao: em-pe',
    'beneficios: ["Alonga o quadril."]',
    'contraindicacoes: ["Dor aguda no joelho."]',
    `imagem: ${imagem}`,
  ].filter((c) => !semCampo || !c.startsWith(`${semCampo}:`));
  return `---\n${campos.join('\n')}\n${extra}---\n${corpo}`;
};

async function montar(notas: Record<string, Nota>) {
  const raiz = await mkdtemp(path.join(tmpdir(), 'maluvya-sync-'));
  pastas.push(raiz);
  const [poses, imagens, saida] = [
    path.join(raiz, 'Maluvya', 'Poses'),
    path.join(raiz, 'Maluvya', 'Ilustracoes'),
    path.join(raiz, 'saida'),
  ];
  await Promise.all([poses, imagens, saida].map((p) => mkdir(p, { recursive: true })));
  const png = await sharp({ create: { width: 64, height: 64, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: { create: { width: 30, height: 30, channels: 4, background: 'red' } } }])
    .png()
    .toBuffer();
  for (const [nome, n] of Object.entries(notas)) {
    await writeFile(path.join(poses, `${nome}.md`), nota(nome, n));
    if (n.imagem === undefined) await writeFile(path.join(imagens, `${n.slug}.png`), png);
  }
  const sync = (...args: string[]) =>
    new Promise<{ codigo: number; texto: string }>((ok) => {
      // Sempre com as duas variáveis: o teste não pode tocar no vault nem no conteúdo de verdade.
      execFile(
        process.execPath,
        [path.resolve(import.meta.dirname, '../src/sync-poses.ts'), ...args],
        { env: { ...process.env, MALUVYA_VAULT: raiz, MALUVYA_SAIDA: saida } },
        (e, out, err) => ok({ codigo: e ? Number(e.code) : 0, texto: out + err }),
      );
    });
  const gerado = async () => {
    const [catalogo, codigo, arquivos] = await Promise.all([
      readFile(path.join(saida, 'poses.json'), 'utf8'),
      readFile(path.join(saida, 'images.ts'), 'utf8'),
      readdir(path.join(saida, 'images')),
    ]);
    return {
      poses: (JSON.parse(catalogo) as { poses: { slug: string; relacionadas: string[] }[] }).poses,
      tudo: [catalogo, codigo, ...arquivos].join('\n'),
    };
  };
  const vazia = () =>
    access(path.join(saida, 'poses.json')).then(
      () => false,
      () => true,
    );
  return { sync, gerado, vazia };
}

describe('sync-poses', () => {
  it('só publica a revisada; do rascunho não sai nome, texto nem imagem', async () => {
    const { sync, gerado } = await montar({
      Gato: { revisado: true, slug: 'gato' },
      Secreta: { revisado: false, slug: 'secreta' },
      Esquecida: { slug: 'esquecida' },
    });
    const r = await sync();
    assert.equal(r.codigo, 0, r.texto);
    const g = await gerado();
    assert.deepEqual(
      g.poses.map((p) => p.slug),
      ['gato'],
    );
    assert.doesNotMatch(g.tudo, /secreta|esquecida/i);
  });
  it('"revisado" escrito como texto não vale', async () => {
    const { sync, gerado } = await montar({
      Gato: { revisado: true, slug: 'gato' },
      Quase: { slug: 'quase', extra: 'revisado: "true"\n' },
    });
    assert.equal((await sync()).codigo, 0);
    assert.doesNotMatch((await gerado()).tudo, /quase/i);
  });
  it('link de uma publicada para um rascunho some, sem vazar o nome', async () => {
    const { sync, gerado } = await montar({
      Gato: { revisado: true, slug: 'gato', extra: 'relacionadas: ["[[Secreta]]", "[[Vaca]]"]\n' },
      Vaca: { revisado: true, slug: 'vaca' },
      Secreta: { slug: 'secreta' },
    });
    const r = await sync();
    const g = await gerado();
    assert.deepEqual(g.poses.find((p) => p.slug === 'gato')?.relacionadas, ['vaca']);
    assert.doesNotMatch(g.tudo, /secreta/i);
    assert.match(r.texto, /relacionada ignorada/);
  });
  it('pose que deixa de ser revisada sai do app, com as imagens', async () => {
    const v = await montar({ Gato: { revisado: true, slug: 'gato' }, Vaca: { revisado: true, slug: 'vaca' } });
    await v.sync();
    const antes = await v.gerado();
    assert.match(antes.tudo, /vaca-full/);
    const pasta = pastas.at(-1)!;
    await writeFile(path.join(pasta, 'Maluvya', 'Poses', 'Vaca.md'), nota('Vaca', { revisado: false, slug: 'vaca' }));
    await v.sync();
    assert.doesNotMatch((await v.gerado()).tudo, /vaca/i);
  });

  const comErro: [string, Record<string, Nota>][] = [
    ['sem contraindicação', { Gato: { revisado: true, slug: 'gato', semCampo: 'contraindicacoes' } }],
    ['sem a execução', { Gato: { revisado: true, slug: 'gato', corpo: 'Só um texto.\n' } }],
    ['sem a ilustração no vault', { Gato: { revisado: true, slug: 'gato', imagem: 'nao-existe.png' } }],
    ['com slug repetido', { Gato: { revisado: true, slug: 'gato' }, Outro: { revisado: true, slug: 'gato' } }],
  ];
  for (const [caso, notas] of comErro) {
    it(`uma revisada ${caso} para tudo, sem escrever nada`, async () => {
      const { sync, vazia } = await montar({ Boa: { revisado: true, slug: 'boa' }, ...notas });
      const r = await sync();
      assert.notEqual(r.codigo, 0, r.texto);
      assert.equal(await vazia(), true);
    });
  }
  it('--verificar não escreve nada', async () => {
    const { sync, vazia } = await montar({ Gato: { revisado: true, slug: 'gato' } });
    assert.equal((await sync('--verificar')).codigo, 0);
    assert.equal(await vazia(), true);
  });
});
