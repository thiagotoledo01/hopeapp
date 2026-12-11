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
  proximo: z.number().int().nonnegative().optional(),
});

export type Attendant = z.infer<typeof attendant>;

/**
 * Lê a fila com tolerância: entradas inválidas são ignoradas para que um
 * número mal cadastrado não derrube as confirmações dos demais.
 */
export function attendantQueue(value: unknown): { atendentes: Attendant[]; proximo: number } | null {
  if (!value || typeof value !== 'object') return null;
  const parsed = queue.safeParse(value);
  if (!parsed.success) return null;
  const atendentes = parsed.data.atendentes.flatMap((entry) => {
    const valid = attendant.safeParse(entry);
    return valid.success ? [valid.data] : [];
  });
  return atendentes.length ? { atendentes, proximo: parsed.data.proximo ?? 0 } : null;
}

export interface AttendantTurn {
  numero: string;
  /** Próximo índice da fila; ausente quando a chamada usou o número de reserva. */
  proximo?: number;
}

/** Escolhe o próximo atendente e devolve o índice seguinte para a fila girar. */
export function nextAttendant(value: unknown, fallback?: string): AttendantTurn | null {
  const current = attendantQueue(value);
  if (!current) return fallback ? { numero: fallback } : null;
  const index = current.proximo % current.atendentes.length;
  return {
    numero: current.atendentes[index]!.numero,
    proximo: (index + 1) % current.atendentes.length,
  };
}
