import { preencher, type Traduzir } from './idiomas.ts';

/** Dias como o sistema de avisos do celular conta: 1 = domingo, 7 = sábado. Na tela, a semana começa na segunda. */
export const DIAS_DA_SEMANA = [
  { dia: 2, curto: 'seg', nome: 'Segunda' },
  { dia: 3, curto: 'ter', nome: 'Terça' },
  { dia: 4, curto: 'qua', nome: 'Quarta' },
  { dia: 5, curto: 'qui', nome: 'Quinta' },
  { dia: 6, curto: 'sex', nome: 'Sexta' },
  { dia: 7, curto: 'sáb', nome: 'Sábado' },
  { dia: 1, curto: 'dom', nome: 'Domingo' },
] as const;

export type Horario = { hora: number; minuto: number };

/** Anda `minutos` no relógio, passando pela meia-noite. */
export function mudarHorario({ hora, minuto }: Horario, minutos: number): Horario {
  const total = (((hora * 60 + minuto + minutos) % 1440) + 1440) % 1440;
  return { hora: Math.floor(total / 60), minuto: total % 60 };
}

const dois = (n: number) => String(n).padStart(2, '0');
export const formatarHorario = ({ hora, minuto }: Horario): string => `${dois(hora)}:${dois(minuto)}`;

/** "todos os dias às 07:00" ou "seg, qua e sex às 07:00". */
export function resumoDoLembrete(dias: readonly number[], horario: Horario, t: Traduzir = preencher): string {
  const nomes = DIAS_DA_SEMANA.filter((d) => dias.includes(d.dia)).map((d) => t(d.curto));
  const quais =
    nomes.length === 7
      ? t('todos os dias')
      : nomes.length > 1
        ? t('{dias} e {ultimo}', { dias: nomes.slice(0, -1).join(', '), ultimo: nomes.at(-1) })
        : (nomes[0] ?? t('nenhum dia'));
  return t('{dias} às {hora}', { dias: quais, hora: formatarHorario(horario) });
}
