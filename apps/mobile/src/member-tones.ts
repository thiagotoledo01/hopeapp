export const memberTones = {
  cyan: { bright: '#24DBF4', light: '#055B71', dark: '#7FECFC' },
  purple: { bright: '#AB6BFF', light: '#6728BB', dark: '#DCB9FF' },
  lime: { bright: '#9EEB4D', light: '#355D06', dark: '#C4F884' },
  amber: { bright: '#FFC63D', light: '#754702', dark: '#FFE295' },
} as const;

export type MemberTone = keyof typeof memberTones;
