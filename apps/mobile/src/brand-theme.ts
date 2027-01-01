/**
 * Tema visual do Hope App — vitral, ouro e serifa.
 *
 * Base creme no claro e roxo profundo no escuro, cartões com borda dourada fina,
 * tipografia serifada nos títulos e detalhes em degradê dourado.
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
  /** Texto dourado legível para olhos, setas e sobre-títulos. */
  goldText: string;
  /** Borda fina dos cartões. */
  cardBorder: string;
  /** Divisórias internas de listas. */
  divider: string;
  /** Contorno dos botões circulares do cabeçalho. */
  headerRing: string;
  /** Traço do ícone dentro dos anéis coloridos. */
  ringInk: string;
  /** Texto sobre o degradê dourado. */
  onGold: string;
  /** Barra inferior flutuante. */
  navSurface: string;
  navBorder: string;
  navInactive: string;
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
  line: '#EFE6D8',
  text: '#1E1237',
  muted: '#5F5475',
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
  goldText: '#895700',
  cardBorder: '#DFCFB0',
  divider: '#ECE3D6',
  headerRing: '#DFCFB0',
  ringInk: '#895700',
  onGold: '#1A1029',
  navSurface: '#FFFFFF',
  navBorder: '#DFCFB0',
  navInactive: '#5F5475',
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
  surface: '#130F1B',
  line: 'rgba(231, 198, 139, 0.16)',
  text: '#FAF9FD',
  muted: '#CEC5E1',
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
  goldText: '#F0D592',
  cardBorder: 'rgba(211,187,138,0.4)',
  divider: 'rgba(255,255,255,0.14)',
  headerRing: 'rgba(211,187,138,0.4)',
  ringInk: '#F0D592',
  onGold: '#1A1029',
  navSurface: 'rgba(28,20,45,0.6)',
  navBorder: 'rgba(211,187,138,0.4)',
  navInactive: '#CEC5E1',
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
