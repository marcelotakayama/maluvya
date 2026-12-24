import { Platform, Share } from 'react-native';

/** Web: baixa o arquivo. Celular: abre o compartilhar do sistema, para a pessoa salvar onde quiser. */
export async function entregarArquivo(nome: string, texto: string): Promise<void> {
  if (Platform.OS !== 'web') {
    await Share.share({ title: nome, message: texto });
    return;
  }
  const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
