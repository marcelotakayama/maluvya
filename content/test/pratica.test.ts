import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ajustarTempo,
  andar,
  anterior,
  continuar,
  duracaoPrevista,
  encerrar,
  formatarDuracao,
  formatarRelogio,
  iniciarPratica,
  montarEtapas,
  moverItem,
  pausar,
  proxima,
  resumir,
  resumoDaSequencia,
  segundosRestantes,
  tempoComum,
  tempoDoItem,
  tempoNaEtapa,
} from '../src/pratica.ts';
import { trocaDeLado } from '../src/idiomas.ts';

const itens = (...tempos: (number | null)[]) => tempos.map((duracao, i) => ({ pose: `p${i}`, duracao }));
/** 5 s de preparo, 30 s, 10 s de descanso, 20 s. */
const guiada = montarEtapas(itens(30, 20), 10);
const livre = montarEtapas(itens(null, null), null);
/** 5 s de preparo, 30 s de um lado, 5 s de troca, 30 s do outro. */
const doisLados = montarEtapas([{ pose: 'a', duracao: 30, lados: true }], null);

describe('ajustarTempo/2', () => {
  it('de 5 em 5 até 1 minuto, depois de 15 em 15, nos dois sentidos', () => {
    assert.deepEqual(
      [ajustarTempo(30, 1), ajustarTempo(55, 1), ajustarTempo(60, 1), ajustarTempo(75, -1), ajustarTempo(60, -1)],
      [35, 60, 75, 60, 55],
    );
  });
  it('sem tempo é o que vem antes do mínimo; o máximo segura', () => {
    assert.deepEqual([ajustarTempo(null, 1), ajustarTempo(null, -1), ajustarTempo(5, -1), ajustarTempo(1800, 1)], [5, null, null, 1800]);
  });
});

describe('tempoComum/1', () => {
  it('o tempo igual em todas, ou varia', () => {
    assert.deepEqual(
      [tempoComum(itens(30, 30)), tempoComum(itens(null)), tempoComum([]), tempoComum(itens(30, null))],
      [30, null, null, 'varia'],
    );
  });
});

describe('moverItem/3', () => {
  it('move para baixo e para cima sem mexer na original', () => {
    const l = ['a', 'b', 'c'];
    assert.deepEqual(
      [moverItem(l, 0, 2), moverItem(l, 2, 0), l],
      [
        ['b', 'c', 'a'],
        ['c', 'a', 'b'],
        ['a', 'b', 'c'],
      ],
    );
  });
  it('posição que não existe não muda nada', () => assert.deepEqual(moverItem(['a'], 5, 0), ['a']));
});

describe('duracaoPrevista/2 e resumoDaSequencia/2', () => {
  it('soma as posturas e o descanso só entre elas', () => {
    assert.equal(duracaoPrevista(itens(30, 30, 30), 10), 110);
    assert.equal(duracaoPrevista(itens(30), 10), 30);
    assert.equal(resumoDaSequencia(itens(30, 30, 30), 10), '3 posturas · 1 min 50 s');
  });
  it('uma postura sem tempo: não há previsão', () => {
    assert.equal(duracaoPrevista(itens(30, null), null), null);
    assert.equal(resumoDaSequencia(itens(null), null), '1 postura · no seu ritmo');
  });
});

describe('tempoDoItem/1 e trocaDeLado/1', () => {
  it('dois lados: o tempo inteiro em cada um, mais a troca', () => {
    assert.equal(tempoDoItem({ pose: 'a', duracao: 30, lados: true }), 65);
    assert.equal(tempoDoItem({ pose: 'a', duracao: 30, lados: false }), 30);
    assert.equal(tempoDoItem({ pose: 'a', duracao: null, lados: true }), null);
    assert.equal(duracaoPrevista([{ pose: 'a', duracao: 30, lados: true }, ...itens(20)], 10), 95);
  });
  it('o passo a passo diz se a postura troca de lado', () => {
    assert.equal(trocaDeLado({ passos: ['Deite.', 'Fique 5 respirações e troque de lado.'] }), true);
    assert.equal(trocaDeLado({ passos: ['Aproxime os pés do quadril, um de cada lado.'] }), false);
  });
});

describe('formatarDuracao/1 e formatarRelogio/1', () => {
  it('só as unidades que existem', () => {
    assert.deepEqual([0, 45, 60, 90, 3600, 3661].map(formatarDuracao), ['0 s', '45 s', '1 min', '1 min 30 s', '1 h', '1 h 1 min 1 s']);
  });
  it('minutos e segundos com dois dígitos', () => assert.deepEqual([5, 65, 600].map(formatarRelogio), ['0:05', '1:05', '10:00']));
});

describe('montarEtapas/2', () => {
  it('preparo só antes de postura com tempo; descanso só entre posturas', () => {
    assert.deepEqual(
      guiada.map((e) => [e.tipo, e.indice, e.duracao]),
      [
        ['preparo', 0, 5],
        ['postura', 0, 30],
        ['descanso', 1, 10],
        ['postura', 1, 20],
      ],
    );
    assert.deepEqual(
      livre.map((e) => e.tipo),
      ['postura', 'postura'],
    );
  });
});

describe('dois lados', () => {
  it('um lado, a troca e o outro; sem tempo, a troca é o próprio toque', () => {
    assert.deepEqual(
      doisLados.map((e) => [e.tipo, e.duracao, e.lado]),
      [
        ['preparo', 5, undefined],
        ['postura', 30, 1],
        ['troca', 5, undefined],
        ['postura', 30, 2],
      ],
    );
    assert.deepEqual(
      montarEtapas([{ pose: 'a', duracao: null, lados: true }], null).map((e) => [e.tipo, e.lado]),
      [
        ['postura', 1],
        ['postura', 2],
      ],
    );
  });
  it('conta como uma postura, feita só no segundo lado', () => {
    assert.deepEqual(andar(iniciarPratica(0), doisLados, 36_000).feitas, []);
    const p = andar(iniciarPratica(0), doisLados, 70_000);
    assert.deepEqual(resumir(p, 1), { totalMs: 65_000, posturasMs: 60_000, descansoMs: 5000, feitas: 1, total: 1 });
  });
  it('voltar no segundo lado refaz o primeiro', () => {
    assert.equal(anterior(andar(iniciarPratica(0), doisLados, 45_000), doisLados, 45_000).etapa, 1);
  });
});

describe('andar/3', () => {
  it('segue a ordem sozinho e termina, com os tempos exatos', () => {
    let p = iniciarPratica(1000);
    for (let t = 1000; t <= 70_000; t += 333) p = andar(p, guiada, t);
    assert.equal(p.fim, true);
    assert.deepEqual(resumir(p, 2), { totalMs: 60_000, posturasMs: 50_000, descansoMs: 10_000, feitas: 2, total: 2 });
  });
  it('um salto do relógio passa por várias etapas sem perder tempo', () => {
    const p = andar(iniciarPratica(0), guiada, 47_000);
    assert.deepEqual([p.etapa, tempoNaEtapa(p, 47_000), segundosRestantes(p, guiada, 47_000)], [3, 2000, 18]);
  });
  it('sem tempo definido, espera a pessoa', () => {
    const p = andar(iniciarPratica(0), livre, 999_000);
    assert.deepEqual([p.etapa, segundosRestantes(p, livre, 999_000)], [0, null]);
  });
});

describe('pausar/2 e continuar/2', () => {
  it('a pausa não conta no tempo e retoma de onde parou', () => {
    let p = pausar(andar(iniciarPratica(0), guiada, 15_000), 15_000);
    assert.equal(andar(p, guiada, 500_000).etapa, 1);
    assert.equal(segundosRestantes(p, guiada, 500_000), 20);
    p = continuar(p, 500_000);
    assert.equal(segundosRestantes(p, guiada, 501_000), 19);
  });
  it('repetir pausar ou continuar não muda nada', () => {
    const p = iniciarPratica(0);
    assert.equal(continuar(p, 10), p);
    const parada = pausar(p, 10);
    assert.equal(pausar(parada, 20), parada);
  });
});

describe('proxima/3', () => {
  it('sem tempo: avançar conta a postura como feita, e a última termina', () => {
    let p = proxima(iniciarPratica(0), livre, 12_000);
    assert.deepEqual([p.etapa, p.feitas], [1, [0]]);
    p = proxima(p, livre, 20_000);
    assert.deepEqual([p.fim, resumir(p, 2)], [true, { totalMs: 20_000, posturasMs: 20_000, descansoMs: 0, feitas: 2, total: 2 }]);
    assert.equal(proxima(p, livre, 30_000), p);
  });
  it('com tempo: só conta quem ficou pelo menos metade', () => {
    const naPostura = andar(iniciarPratica(0), guiada, 5000);
    assert.deepEqual(proxima(naPostura, guiada, 19_000).feitas, []);
    assert.deepEqual(proxima(naPostura, guiada, 20_000).feitas, [0]);
  });
  it('pula o preparo e o descanso sem contar como postura', () => {
    const p = proxima(iniciarPratica(0), guiada, 1000);
    assert.deepEqual([p.etapa, p.feitas, p.posturasMs], [1, [], 0]);
  });
  it('pausado continua pausado', () => assert.equal(proxima(pausar(iniciarPratica(0), 0), livre, 5000).desde, null));
});

describe('anterior/3', () => {
  it('volta para a postura anterior, pulando o descanso', () => {
    assert.equal(anterior(andar(iniciarPratica(0), guiada, 46_000), guiada, 46_000).etapa, 1);
    assert.equal(anterior(andar(iniciarPratica(0), guiada, 36_000), guiada, 36_000).etapa, 1);
  });
  it('na primeira, recomeça; refazer não conta duas vezes', () => {
    const p = anterior(andar(iniciarPratica(0), guiada, 20_000), guiada, 20_000);
    assert.deepEqual([p.etapa, tempoNaEtapa(p, 20_000)], [1, 0]);
    let q = proxima(iniciarPratica(0), livre, 1000);
    q = proxima(anterior(q, livre, 2000), livre, 3000);
    assert.deepEqual(q.feitas, [0]);
  });
  it('depois do fim, nada muda', () => {
    const p = encerrar(iniciarPratica(0), livre, 0);
    assert.equal(anterior(p, livre, 1), p);
  });
});

describe('encerrar/3', () => {
  it('guarda o tempo até ali e só conta a postura que passou da metade', () => {
    const p = andar(iniciarPratica(0), guiada, 47_000);
    assert.deepEqual(resumir(encerrar(p, guiada, 50_000), 2), {
      totalMs: 45_000,
      posturasMs: 35_000,
      descansoMs: 10_000,
      feitas: 1,
      total: 2,
    });
    assert.equal(encerrar(p, guiada, 56_000).feitas.length, 2);
  });
  it('postura sem tempo em andamento não conta; encerrar de novo não muda', () => {
    const p = encerrar(iniciarPratica(0), livre, 60_000);
    assert.deepEqual([p.fim, p.feitas, continuar(p, 1)], [true, [], p]);
    assert.equal(encerrar(p, livre, 70_000), p);
  });
});
