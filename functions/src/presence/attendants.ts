import { z } from 'zod';
import { phoneNumber } from './domain';

/** Documento privado com a fila de atendentes do WhatsApp. Nunca é exposto por rota pública. */
export const ATTENDANTS_COLLECTION = 'configuracoes';
export const ATTENDANTS_ID = 'whatsapp_atendentes';
export const ATTENDANTS_PATH = `${ATTENDANTS_COLLECTION}/${ATTENDANTS_ID}`;
const attendant = z.strictObject({
  nome: z.string().trim().min(1).max(40),
  numero: phoneNumber,
});
const queue = z.object({
  atendentes: z.array(z.unknown()).max(20).default([]),
  proximo: z.number().int().nonnegative().default(0),
});

export type Attendant = z.infer<typeof attendant>;

export function testContact(value: unknown, integrationNumber?: string) {
  const config = z.object({ contatoTeste: attendant.optional() }).safeParse(value ?? {});
  if (!config.success) return undefined;
  const contact = config.data.contatoTeste;
  return contact ? (contact.nome === 'Thiago' ? contact.numero : undefined) : integrationNumber;
}

const order = ['Marina', 'Alice', 'Beatriz'];

/** A ordem não depende da posição dos contatos no cadastro privado. */
export function attendantQueue(value: unknown): { atendentes: Attendant[]; proximo: number } | null {
  if (!value || typeof value !== 'object') return null;
  const parsed = queue.safeParse(value);
  if (!parsed.success) return null;
  const entries = parsed.data.atendentes.flatMap((entry) => {
    const valid = attendant.safeParse(entry);
    return valid.success ? [valid.data] : [];
  });
  const atendentes: Attendant[] = [];
  for (const nome of order) {
    const matches = entries.filter(entry => entry.nome === nome);
    if (matches.length !== 1) return null;
    const selected = matches[0]!;
    if (entries.some(entry => entry !== selected && entry.numero === selected.numero)) return null;
    atendentes.push(selected);
  }
  return { atendentes, proximo: parsed.data.proximo };
}

export interface AttendantTurn {
  numero: string;
  proximo: number;
}

/** Escolhe o próximo atendente e devolve o índice seguinte para a fila girar. */
export function nextAttendant(value: unknown): AttendantTurn | null {
  const current = attendantQueue(value);
  if (!current) return null;
  const index = current.proximo % current.atendentes.length;
  return {
    numero: current.atendentes[index]!.numero,
    proximo: (index + 1) % current.atendentes.length,
  };
}
