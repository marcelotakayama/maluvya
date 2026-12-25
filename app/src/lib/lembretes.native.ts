import type { Horario } from '@maluvya/content';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { t } from '@/lib/idioma';

export type AlvoDoLembrete = { tipo: 'sequencia' | 'pronta'; id: string };
export type Lembrete = { nome: string; dias: number[]; horario: Horario };

/**
 * Lembretes no próprio celular, sem servidor: um aviso semanal por dia escolhido. O sistema guarda os
 * avisos, e a lista dele é a única fonte: não há cópia para ficar diferente.
 */
export const temLembretes = true;
const CANAL = 'lembretes';

type Dados = AlvoDoLembrete & { nome: string; dia: number; horario: Horario };
const chave = ({ tipo, id }: AlvoDoLembrete, dia: number) => `lembrete-${tipo}-${id}-${dia}`;

async function dadosDe(alvo: AlvoDoLembrete): Promise<Dados[]> {
  const agendados = await Notifications.getAllScheduledNotificationsAsync();
  return agendados.map((n) => n.content.data as unknown as Dados).filter((d) => d?.tipo === alvo.tipo && d.id === alvo.id);
}

export async function lerLembrete(alvo: AlvoDoLembrete): Promise<Lembrete | null> {
  const dados = await dadosDe(alvo);
  const um = dados[0];
  return um ? { nome: um.nome, horario: um.horario, dias: dados.map((d) => d.dia) } : null;
}

export async function apagarLembrete(alvo: AlvoDoLembrete): Promise<void> {
  for (const { dia } of await dadosDe(alvo)) await Notifications.cancelScheduledNotificationAsync(chave(alvo, dia));
}

export async function salvarLembrete(alvo: AlvoDoLembrete, { nome, dias, horario }: Lembrete): Promise<boolean> {
  // No Android 13+, o pedido de permissão só aparece se já houver um canal.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CANAL, {
      name: 'Lembretes de prática',
      importance: AndroidImportance.DEFAULT,
    });
  }
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return false;
  await apagarLembrete(alvo);
  for (const dia of dias) {
    await Notifications.scheduleNotificationAsync({
      identifier: chave(alvo, dia),
      content: { title: t('Hora da sua prática'), body: nome, data: { ...alvo, nome, dia, horario } satisfies Dados },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        channelId: CANAL,
        weekday: dia,
        hour: horario.hora,
        minute: horario.minuto,
      },
    });
  }
  return true;
}

/** Saiu da conta: o aparelho para de avisar. */
export const apagarLembretes = async (): Promise<void> => {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Sem o módulo de avisos (Expo Go antigo), não há o que cancelar.
  }
};
