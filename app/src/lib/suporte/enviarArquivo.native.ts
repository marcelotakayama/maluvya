import type { DocumentPickerAsset } from 'expo-document-picker';
import { File, UploadType } from 'expo-file-system';

/** Manda o arquivo direto para o endereço temporário do Storage, sem carregar tudo na memória. */
export async function enviarArquivo(arquivo: DocumentPickerAsset, tipo: string, url: string): Promise<boolean> {
  try {
    const r = await new File(arquivo.uri).upload(url, {
      httpMethod: 'PUT',
      uploadType: UploadType.BINARY_CONTENT,
      headers: { 'Content-Type': tipo },
    });
    return r.status === 200;
  } catch {
    return false;
  }
}
