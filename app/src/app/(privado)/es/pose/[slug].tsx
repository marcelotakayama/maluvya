import type { GenerateMetadataFunction } from 'expo-router/server';
import { cabecalhoDaPose } from '../../pose/[slug]';

export { default, generateStaticParams } from '../../pose/[slug]';
export const generateMetadata: GenerateMetadataFunction = async (_pedido, params) => cabecalhoDaPose(params.slug, 'es');
