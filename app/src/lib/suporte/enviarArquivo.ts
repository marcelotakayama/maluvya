import type { DocumentPickerAsset } from 'expo-document-picker';

/** Manda o arquivo direto para o endereço temporário do Storage. */
export async function enviarArquivo(arquivo: DocumentPickerAsset, tipo: string, url: string): Promise<boolean> {
  try {
    return (await fetch(url, { method: 'PUT', headers: { 'Content-Type': tipo }, body: arquivo.file })).ok;
  } catch {
    return false;
  }
}
