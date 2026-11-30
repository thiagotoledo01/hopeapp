import { eventCategories, fitCategories, noticeCategories, prayerCategories, schemas } from '@hope/shared';
import { titleOf, type Item } from './api';

type Kind = 'text' | 'long' | 'choices' | 'boolean' | 'number' | 'lines' | 'responsible' | 'days' | 'reading';
type Field = { id: string; label: string; kind: Kind; required?: boolean; options?: readonly string[]; placeholder?: string };
const f = (id: string, label: string, kind: Kind = 'text', required = false, options?: readonly string[], placeholder?: string): Field => ({ id, label, kind, required, options, placeholder });
const status = (options = ['rascunho', 'publicado', 'arquivado']) => f('status', 'Situação', 'choices', true, options);
const title = f('titulo', 'Título', 'text', true);
const desc = f('descricao', 'Descrição', 'long', true);
const image = f('imagem', 'Imagem (URL HTTPS)');
const date = f('data', 'Data (AAAA-MM-DD)', 'text', true, undefined, '2026-12-14');
const category = (options: readonly string[]) => f('categoria', 'Categoria', 'choices', true, options);
const common = [title, desc, status(), image];
const event = [
  title, desc, status(['rascunho', 'publicado', 'cancelado', 'arquivado']), image, category(eventCategories), f('atividade', 'Atividade Hope Fit', 'choices', false, fitCategories),
  date, f('horario', 'Horário (HH:mm)', 'text', true, undefined, '19:30'), f('local', 'Local', 'text', true), f('administradorId', 'Responsável', 'responsible', true),
  f('limiteParticipantes', 'Limite de participantes', 'number'), f('prazoConfirmacao', 'Prazo de confirmação (ISO, com fuso)'), f('confirmacaoHabilitada', 'Confirmar pelo WhatsApp', 'boolean'),
];
export const fields = {
  avisos: [...common, category(noticeCategories), f('prioridade', 'Prioridade', 'choices', true, ['normal', 'importante', 'urgente']), f('fixado', 'Fixar aviso', 'boolean'), f('publicadoEm', 'Publicação programada (ISO, com fuso)'), f('expiraEm', 'Expiração (ISO, com fuso)'), f('eventoCodigo', 'Código do evento vinculado'), f('confirmacaoHabilitada', 'Habilitar confirmação', 'boolean')],
  eventos: event,
  'hope-fit': event.filter(({ id }) => id !== 'categoria'),
  pocket: [...common, f('tema', 'Tema', 'text', true), date, f('pregador', 'Pregador'), f('condutor', 'Condutor'), f('topicos', 'Tópicos (um por linha)', 'lines', true), f('referencias', 'Referências (uma por linha)', 'lines'), f('frases', 'Frases (uma por linha)', 'lines'), f('reflexao', 'Reflexão', 'long', true), f('recados', 'Recados (um por linha)', 'lines'), f('galeriaUrl', 'Galeria (URL HTTPS)')],
  oracoes: [...common, category(prayerCategories), f('texto', 'Oração', 'long', true)],
  intencoes: common,
  novenas: [...common, f('introducao', 'Introdução', 'long', true), f('instrucoes', 'Instruções', 'long', true), f('dias', 'Dias de oração', 'days', true)],
  galeria: [title, f('descricao', 'Descrição', 'long'), status(), image, date, f('eventoCodigo', 'Código do evento vinculado'), category(eventCategories), f('url', 'Álbum (URL HTTPS)', 'text', true)],
  perguntas: [status(['pendente', 'publicado', 'arquivado', 'rejeitado']), f('resposta', 'Resposta', 'long')],
  sugestoes: [status(['nao_lida', 'lida', 'em_analise', 'aceita', 'concluida', 'arquivada'])],
  liturgia: [title, date, f('tempo', 'Tempo litúrgico', 'text', true), f('cor', 'Cor litúrgica', 'text', true), f('primeiraLeitura', 'Primeira leitura', 'reading', true), f('salmo', 'Salmo', 'reading', true), f('segundaLeitura', 'Segunda leitura', 'reading'), f('evangelho', 'Evangelho', 'reading', true), f('reflexao', 'Reflexão', 'long'), f('fonte', 'Fonte autorizada (URL HTTPS)', 'text', true), status()],
  termos: [f('termo', 'Termo', 'text', true), f('nivel', 'Nível', 'choices', true, ['suspeito', 'bloqueado'])],
  notificacoes: [title, f('descricao', 'Mensagem pública', 'long', true), f('destino', 'Aba de destino', 'choices', true, ['inicio', 'oracao', 'agenda', 'pocket', 'mais'])],
} satisfies Record<string, Field[]>;
export type Editable = keyof typeof fields;
export type AdminResource = Editable | 'administradores' | 'auditoria' | 'presencas';
export const labelOf = (item: Item) => typeof item.termo === 'string' ? item.termo : typeof item.acao === 'string' ? `${item.acao} · ${String(item.recurso ?? '')}` : titleOf(item);
export const noCreate: AdminResource[] = ['perguntas', 'sugestoes', 'auditoria', 'administradores', 'presencas'];
export const noEdit: AdminResource[] = ['notificacoes', 'auditoria', 'presencas'];
export const noDelete: AdminResource[] = [...noEdit, 'eventos', 'hope-fit', 'administradores'];
export function initialValues(resource: Editable, item?: Item) {
  const draft: Record<string, unknown> = {};
  for (const field of fields[resource]) {
    const value = item?.[field.id];
    if (field.kind === 'lines') draft[field.id] = Array.isArray(value) ? value.join('\n') : '';
    else if (field.kind === 'days') draft[field.id] = Array.isArray(value) && value.length ? value : [{ oracao: '', reflexao: '' }];
    else if (field.kind === 'boolean') draft[field.id] = value === true;
    else if (field.kind === 'number') draft[field.id] = value === undefined ? '' : String(value);
    else draft[field.id] = value ?? (field.required && field.options ? field.options[0] : '');
  }
  return draft;
}
export function payload(resource: Editable, draft: Record<string, unknown>, adminName: string) {
  const body: Record<string, unknown> = {};
  for (const field of fields[resource]) {
    const value = draft[field.id];
    if (field.kind === 'reading' && !field.required && value && typeof value === 'object' && !Object.values(value).some(Boolean)) continue;
    if (value === '' && !field.required && field.kind !== 'lines') continue;
    body[field.id] = field.kind === 'number' ? (value === '' ? undefined : Number(value))
      : field.kind === 'lines' ? String(value).split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
        : value === '' && ['reading', 'days'].includes(field.kind) ? undefined : value;
  }
  if (resource === 'avisos') body.autor = adminName;
  if (resource === 'hope-fit') body.categoria = 'Hope Fit';
  if (resource === 'eventos' && body.categoria !== 'Hope Fit') delete body.atividade;
  const result = schemas[resource === 'hope-fit' ? 'eventos' : resource].safeParse(body);
  if (!result.success) {
    const issue = result.error.issues[0];
    const label = fields[resource].find((field) => field.id === issue?.path[0])?.label ?? 'Formulário';
    const detail = issue?.code === 'custom' ? issue.message : 'confira o preenchimento e o formato.';
    throw new Error(`${label}: ${detail}`);
  }
  return result.data;
}
