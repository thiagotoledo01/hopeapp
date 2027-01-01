import { ResourceList } from '../../src/member';
import { catalog } from '../../src/catalog';
import { Screen } from '../../src/ui';

export default function Pocket() {
  return <Screen title={catalog.pocket[0]} subtitle={catalog.pocket[1]} tone="amber" tabbed variant="pocket"><ResourceList resource="pocket" embedded /></Screen>;
}
