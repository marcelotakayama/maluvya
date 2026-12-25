import { legal } from '@maluvya/content';
import type { Metadata } from 'expo-router/server';
import { TelaLegal } from '@/components/TelaLegal';
import { cabecalho } from '@/lib/site';
import { idiomaAtual } from '@/lib/idioma';

export const generateMetadata = (): Metadata =>
  cabecalho({
    titulo: 'Política de Privacidade | Maluvya',
    descricao: 'Quais dados o Maluvya guarda, para quê e por quanto tempo.',
    caminho: '/privacidade',
  });

export default function Privacidade() {
  return <TelaLegal documento={legal(idiomaAtual()).privacidade} />;
}
