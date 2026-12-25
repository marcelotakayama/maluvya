import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calendarioDoMes,
  contaComoPratica,
  diaDe,
  juntarPraticas,
  mesDe,
  outroMes,
  semanaDe,
  semanasSeguidas,
  tirarPratica,
} from '../src/historico.ts';

// 2026-12-25 é uma sexta; a semana vai de 21 (segunda) a 27 (domingo).
const HOJE = '2026-12-25';

describe('diaDe/1', () => {
  it('o dia no fuso do aparelho, com dois dígitos', () => assert.equal(diaDe(new Date(2026, 0, 5, 23, 59)), '2026-01-05'));
});

describe('semanasSeguidas/2', () => {
  it('conta semanas, não dias: uma prática por semana basta', () => {
    assert.equal(semanasSeguidas(['2026-12-22', '2026-12-20', '2026-12-07'], HOJE), 3);
    assert.equal(semanasSeguidas(['2026-12-22', '2026-12-23'], HOJE), 1);
  });
  it('de segunda a domingo: domingo e segunda são semanas diferentes', () => {
    assert.equal(semanasSeguidas(['2026-12-21', '2026-12-20'], HOJE), 2);
    assert.equal(semanasSeguidas(['2026-12-27', '2026-12-21'], '2026-12-27'), 1);
  });
  it('a semana de hoje ainda sem prática não quebra a conta', () => assert.equal(semanasSeguidas(['2026-12-14', '2026-12-08'], HOJE), 2));
  it('uma semana inteira sem prática recomeça', () => {
    assert.equal(semanasSeguidas(['2026-12-13'], HOJE), 0);
    assert.equal(semanasSeguidas(['2026-12-25', '2026-12-13'], HOJE), 1);
    assert.equal(semanasSeguidas([], HOJE), 0);
  });
  it('atravessa a virada do ano', () => assert.equal(semanasSeguidas(['2027-01-04', '2027-01-01', '2026-12-25'], '2027-01-05'), 3));
});

describe('semanaDe/2', () => {
  it('sete dias, de segunda a domingo, com hoje e os praticados', () => {
    const s = semanaDe(['2026-12-22'], HOJE);
    assert.deepEqual([s[0]?.dia, s[6]?.dia, s.length], ['2026-12-21', '2026-12-27', 7]);
    assert.deepEqual([s.findIndex((d) => d.praticou), s.findIndex((d) => d.hoje)], [1, 4]);
  });
});

describe('mesDe/1 e outroMes/2', () => {
  it('anda para a frente e para trás, passando pelo ano', () => {
    assert.deepEqual(mesDe(HOJE), { ano: 2026, mes: 12 });
    assert.deepEqual(outroMes({ ano: 2026, mes: 12 }, 1), { ano: 2027, mes: 1 });
    assert.deepEqual(outroMes({ ano: 2027, mes: 1 }, -1), { ano: 2026, mes: 12 });
  });
});

describe('calendarioDoMes/3', () => {
  it('dezembro de 2026 começa numa terça e ocupa 5 semanas', () => {
    const c = calendarioDoMes({ ano: 2026, mes: 12 }, ['2026-12-01', '2026-11-30'], HOJE);
    assert.equal(c.length, 5);
    assert.deepEqual([c[0]?.[0], c[0]?.[1]], [null, { dia: '2026-12-01', praticou: true, hoje: false }]);
    assert.deepEqual(c[4]?.slice(3), [{ dia: '2026-12-31', praticou: false, hoje: false }, null, null, null]);
    assert.equal(c.flat().filter((d) => d?.praticou).length, 1);
    assert.equal(c.flat().find((d) => d?.hoje)?.dia, HOJE);
  });
  it('fevereiro bissexto tem 29 dias', () =>
    assert.equal(calendarioDoMes({ ano: 2028, mes: 2 }, [], HOJE).flat().filter(Boolean).length, 29));
});

describe('contaComoPratica/1', () => {
  it('a partir de 10 segundos nas posturas', () => assert.deepEqual([9_999, 10_000].map(contaComoPratica), [false, true]));
});

describe('juntarPraticas/2 e tirarPratica/2', () => {
  const p = (id: string, dia: string) => ({ id, dia });
  const base = { dias: ['2026-12-20', '2026-12-01'], recentes: [p('a', '2026-12-20'), p('b', '2026-12-20')] };
  it('põe as novas no dia certo, sem repetir', () => {
    const r = juntarPraticas(base, [p('a', '2026-12-20'), p('c', '2026-12-19'), p('d', '2026-12-25')]);
    assert.deepEqual(r.dias, ['2026-12-25', '2026-12-20', '2026-12-19', '2026-12-01']);
    assert.deepEqual(
      r.recentes.map((x) => x.id),
      ['d', 'a', 'b', 'c'],
    );
  });
  it('sem nada novo, devolve o mesmo', () => assert.equal(juntarPraticas(base, [p('a', '2026-12-20')]), base));
  it('no mesmo dia, a feita por último vem primeiro', () => {
    const r = juntarPraticas(base, [p('x', '2026-12-20'), p('y', '2026-12-20')]);
    assert.deepEqual(
      r.recentes.map((v) => v.id),
      ['y', 'x', 'a', 'b'],
    );
  });
  it('tirar uma mantém o dia que tem outra, e tira o que ficou vazio', () => {
    const sem = tirarPratica(base, 'a');
    assert.deepEqual([sem.recentes.length, sem.dias], [1, base.dias]);
    assert.deepEqual(tirarPratica(sem, 'b'), { dias: ['2026-12-01'], recentes: [] });
    assert.equal(tirarPratica(base, 'z'), base);
  });
});
