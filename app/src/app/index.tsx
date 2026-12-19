import { Text, View } from 'react-native';
import { catalogo } from '@/lib/catalogo';

// Placeholder da Fase 2: só prova que o catálogo gerado chega ao app.
export default function Inicio() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2F4FA' }}>
      <Text style={{ color: '#2A1A22', fontSize: 18 }}>
        Maluvya: {catalogo.poses.length} poses publicadas
      </Text>
    </View>
  );
}
