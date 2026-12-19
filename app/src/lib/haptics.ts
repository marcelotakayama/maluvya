import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const nativo = Platform.OS !== 'web';

/** Clique leve de seleção: chips e opções de filtro. */
export function toqueSelecao() {
  if (nativo) Haptics.selectionAsync().catch(() => {});
}

/** Impacto leve: ações que mudam a tela inteira (limpar filtros). */
export function toqueAcao() {
  if (nativo) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}
