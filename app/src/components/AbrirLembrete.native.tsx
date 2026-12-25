import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import type { AlvoDoLembrete } from '@/lib/lembretes';

/** Tocar no aviso abre a sequência dele, com o app aberto ou fechado. */
export function AbrirLembrete(): null {
  const resposta = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (resposta?.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const { tipo, id } = resposta.notification.request.content.data as Partial<AlvoDoLembrete>;
    Notifications.clearLastNotificationResponse();
    if (id) router.push({ pathname: tipo === 'pronta' ? '/pronta' : '/sequencia', params: { id } });
  }, [resposta]);
  return null;
}
