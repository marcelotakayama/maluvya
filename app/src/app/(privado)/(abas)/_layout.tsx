import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconeCoracao, IconeInicio, IconePosicao, IconeSequencia } from '@/components/Icones';
import { cor, fonte, tam, traco } from '@/theme/tokens';

/** As partes do app: o que fazer hoje, a biblioteca de posturas, as sequências (as da pessoa e as prontas) e os favoritos. */
export default function LayoutAbas() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: cor.papel },
        tabBarActiveTintColor: cor.acao,
        tabBarInactiveTintColor: cor.tinta2,
        tabBarStyle: {
          height: 64 + bottom,
          paddingTop: 4,
          backgroundColor: cor.folha,
          borderTopWidth: traco,
          borderTopColor: cor.borda,
        },
        tabBarLabelStyle: { fontFamily: fonte.semi, fontSize: tam.mini, lineHeight: 18 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Início', tabBarIcon: ({ color }) => <IconeInicio tamanho={24} corTraco={color as string} /> }}
      />
      <Tabs.Screen
        name="posturas"
        options={{ title: 'Posturas', tabBarIcon: ({ color }) => <IconePosicao tamanho={24} corTraco={color as string} /> }}
      />
      <Tabs.Screen
        name="sequencias"
        options={{ title: 'Sequências', tabBarIcon: ({ color }) => <IconeSequencia tamanho={24} corTraco={color as string} /> }}
      />
      <Tabs.Screen
        name="favoritos"
        options={{ title: 'Favoritos', tabBarIcon: ({ color }) => <IconeCoracao tamanho={24} corTraco={color as string} /> }}
      />
    </Tabs>
  );
}
