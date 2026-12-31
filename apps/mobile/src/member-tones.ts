/** Cores de apoio da identidade visual: tons da logo + versões legíveis para texto. */
export const memberTones = {
  cyan: { bright: '#6FDDEB', light: '#0E5F6B', dark: '#8FE3EE' },
  purple: { bright: '#B596F7', light: '#4B2BA8', dark: '#CDB8FF' },
  lime: { bright: '#8FDE8C', light: '#2F6B3A', dark: '#9FE3A0' },
  amber: { bright: '#FFC27A', light: '#7A4A12', dark: '#FFD08A' },
} as const;

export type MemberTone = keyof typeof memberTones;
