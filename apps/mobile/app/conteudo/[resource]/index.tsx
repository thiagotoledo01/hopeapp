import { Redirect, useLocalSearchParams } from 'expo-router';
import { catalog, type PublicResource } from '../../../src/catalog';
import { Daily, ResourceList } from '../../../src/member';
import { Feedback, Screen } from '../../../src/ui';

export default function PublicListRoute() {
  const { resource } = useLocalSearchParams<{ resource: string }>();
  if (resource === 'evangelho') return <Redirect href={{ pathname: '/conteudo/[resource]', params: { resource: 'liturgia' } }} />;
  if (resource === 'liturgia') return <Daily />;
  if (typeof resource === 'string' && Object.hasOwn(catalog, resource)) return <ResourceList key={resource} resource={resource as PublicResource} />;
  return <Screen title="Conteúdo" back><Feedback empty="Página não encontrada." /></Screen>;
}
