/**
 * Tema visual do Hope App — "Cores da Logo, edição sóbria".
 *
 * Mantém a base editorial do app (papel creme, cartões brancos, bordas finas,
 * sombra suave e tipografia do sistema) e usa ciano, violeta, verde e âmbar da
 * marca em detalhes pontuais, datas em degradê e cartões de destaque.
 */
export type BrandPalette = {
  dark: boolean;
  purple: string;
  sky: string;
  lime: string;
  gold: string;
  green: string;
  red: string;
  bg: string;
  surface: string;
  line: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  soft: string;
  deep: string;
  onDeep: string;
  onDeepMuted: string;
  shadow: string;
  /** Âmbar da marca em selos, filetes e pontos de destaque. */
  pop: string;
  popText: string;
  /** Verde suave para pequenos realces. */
  acid: string;
};

export const brandLight: BrandPalette = {
  dark: false,
  purple: '#9C56B4',
  sky: '#50CDD5',
  lime: '#8BD654',
  gold: '#F6B64F',
  green: '#356918',
  red: '#912C67',
  bg: '#FBF8F2',
  surface: '#FFFFFF',
  line: '#E9E2EE',
  text: '#1E1330',
  muted: '#5B5368',
  accent: '#5B21B6',
  onAccent: '#FFFFFF',
  soft: '#F3ECFB',
  deep: '#2A1250',
  onDeep: '#FFFFFF',
  onDeepMuted: '#D9CCEE',
  shadow: '#2A1250',
  pop: '#F6B64F',
  popText: '#2A1250',
  acid: '#DCEFD0',
};

export const brandDark: BrandPalette = {
  dark: true,
  purple: '#9C56B4',
  sky: '#50CDD5',
  lime: '#8BD654',
  gold: '#F6B64F',
  green: '#A8E278',
  red: '#F2A3D7',
  bg: '#0E0917',
  surface: '#1A1326',
  line: '#2F2542',
  text: '#F8F6FC',
  muted: '#B9B7CB',
  accent: '#CD99ED',
  onAccent: '#21102E',
  soft: '#312047',
  deep: '#241A36',
  onDeep: '#FFFFFF',
  onDeepMuted: '#D9CCEE',
  shadow: '#000000',
  pop: '#FFC66B',
  popText: '#21102E',
  acid: '#C4F884',
};

export const brandPalette = (isDark: boolean): BrandPalette => (isDark ? brandDark : brandLight);

/** Pares de degradê (início → fim) dos cards de destaque, em cores profundas da marca. */
export const brandTiles = {
  purple: ['#6427C7', '#34107A'],
  cyan: ['#0D7388', '#063B4B'],
  lime: ['#3F7D1A', '#1F4A0A'],
  amber: ['#AE530B', '#6F3109'],
  rose: ['#A62460', '#621037'],
} as const;
export type BrandTileColor = keyof typeof brandTiles;

/** Pares de degradê das datas em destaque (mês/dia), com contraste AA no texto. */
export const brandDates = {
  amber: ['#FFD08F', '#F3A64C'],
  purple: ['#6427C7', '#34107A'],
  cyan: ['#0D7388', '#063B4B'],
  rose: ['#A62460', '#621037'],
  lime: ['#3F7D1A', '#1F4A0A'],
} as const;
export type BrandDateColor = keyof typeof brandDates;
