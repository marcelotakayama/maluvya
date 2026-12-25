import { TERMOS } from '@maluvya/content';
import type { Metadata } from 'expo-router/server';
import { TelaLegal } from '@/components/TelaLegal';
import { cabecalho } from '@/lib/site';

export const generateMetadata = (): Metadata =>
  cabecalho({ titulo: 'Termos de Uso | Maluvya', descricao: 'As regras de uso do Maluvya.', caminho: '/termos' });

export default function Termos() {
  return <TelaLegal documento={TERMOS} />;
}
