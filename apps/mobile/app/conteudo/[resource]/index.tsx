import { Redirect, useLocalSearchParams } from 'expo-router';
import { z } from 'zod';
import { catalog, type PublicResource } from '../../../src/catalog';
import { Daily, ResourceList } from '../../../src/member';
import { Feedback, Screen } from '../../../src/ui';

export default function PublicListRoute() {
  const { resource, data } = useLocalSearchParams<{ resource: string; data?: string }>();
  const day = typeof data === 'string' && z.iso.date().safeParse(data).success ? data : undefined;
  if (resource === 'evangelho') return <Redirect href={{ pathname: '/conteudo/[resource]', params: { resource: 'liturgia' } }} />;
  if (resource === 'liturgia') return <Daily initialDate={day} />;
  if (typeof resource === 'string' && Object.hasOwn(catalog, resource)) return <ResourceList key={resource} resource={resource as PublicResource} pocketDay={resource === 'pocket' && z.iso.date().safeParse(data).success ? data : undefined} />;
  return <Screen title="Conteúdo" back><Feedback empty="Página não encontrada." /></Screen>;
}
