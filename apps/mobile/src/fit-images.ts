import { fitCategories } from '@hope/shared';
import type { ImageSourcePropType } from 'react-native';

/**
 * Foto padrão de cada atividade do Hope Fit. O painel pode sobrescrever com
 * uma imagem própria; quando não houver, o app usa esta arte automaticamente.
 */
const fitImages: Record<(typeof fitCategories)[number], ImageSourcePropType> = {
  Corridas: require('../assets/fit/corridas.jpg'),
  'Treinos coletivos na academia': require('../assets/fit/academia.jpg'),
  Caminhadas: require('../assets/fit/caminhadas.jpg'),
  'Terço caminhando': require('../assets/fit/terco.jpg'),
  'Ciclismo ecológico': require('../assets/fit/ciclismo.jpg'),
};

export function fitImage(activity: unknown): ImageSourcePropType | undefined {
  return typeof activity === 'string' && Object.prototype.hasOwnProperty.call(fitImages, activity)
    ? fitImages[activity as keyof typeof fitImages]
    : undefined;
}
