import { useLocalSearchParams } from 'expo-router';
import { adminResources, AdminSection } from '../../src/admin';
import type { AdminResource } from '../../src/admin-fields';
import { Feedback, Screen } from '../../src/ui';

export default function AdminResourceRoute() {
  const { resource, novo } = useLocalSearchParams<{ resource: AdminResource; novo?: string }>();
  if (typeof resource === 'string' && Object.hasOwn(adminResources, resource)) return <AdminSection key={`${resource}:${novo ?? ''}`} resource={resource} create={novo === '1'} />;
  return <Screen title="Administrativo" admin back><Feedback empty="Página não encontrada." /></Screen>;
}
