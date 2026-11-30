import { useLocalSearchParams } from 'expo-router';
import { catalog, type PublicResource } from '../../../src/catalog';
import { ResourceDetail } from '../../../src/member';
import { Feedback, Screen } from '../../../src/ui';

export default function PublicDetailRoute() {
  const { resource, id } = useLocalSearchParams<{ resource: PublicResource; id: string }>();
  if (typeof resource === 'string' && Object.hasOwn(catalog, resource) && typeof id === 'string') return <ResourceDetail key={`${resource}:${id}`} resource={resource} id={id} />;
  return <Screen title="Conteúdo" back><Feedback empty="Página não encontrada." /></Screen>;
}
