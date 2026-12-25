import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DIAS_DA_SEMANA, formatarHorario, mudarHorario, resumoDoLembrete } from '../src/lembretes.ts';

describe('mudarHorario/2', () => {
  it('anda para a frente e para trás, passando pela meia-noite', () => {
    assert.deepEqual(mudarHorario({ hora: 7, minuto: 50 }, 15), { hora: 8, minuto: 5 });
    assert.deepEqual(mudarHorario({ hora: 23, minuto: 45 }, 60), { hora: 0, minuto: 45 });
    assert.deepEqual(mudarHorario({ hora: 0, minuto: 10 }, -15), { hora: 23, minuto: 55 });
  });
});

describe('formatarHorario/1', () => {
  it('sempre com dois dígitos', () => assert.equal(formatarHorario({ hora: 7, minuto: 5 }), '07:05'));
});

describe('resumoDoLembrete/2', () => {
  const as7 = { hora: 7, minuto: 0 };
  it('os dias na ordem da semana, começando na segunda', () => {
    assert.equal(resumoDoLembrete([1, 6, 2], as7), 'seg, sex e dom às 07:00');
    assert.equal(resumoDoLembrete([4], as7), 'qua às 07:00');
  });
  it('a semana inteira e nenhum dia', () => {
    assert.equal(
      resumoDoLembrete(
        DIAS_DA_SEMANA.map((d) => d.dia),
        as7,
      ),
      'todos os dias às 07:00',
    );
    assert.equal(resumoDoLembrete([], as7), 'nenhum dia às 07:00');
  });
});
