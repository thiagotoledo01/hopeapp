import { Archive, Bell, BookHeart, BookOpen, CalendarDays, ClipboardList, Dumbbell, GalleryHorizontalEnd, HandHeart, LayoutDashboard, Lightbulb, Megaphone, MessageCircleQuestion, NotebookTabs, ScanLine, ShieldCheck, ShieldAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { RecordItem } from './api';
import { eventCategories, fitCategories, noticeCategories, permissions, prayerCategories, questionCategories, schemas, suggestionCategories } from '../../../packages/shared/src/index';

export type Field = { key: string; label: string; type?: 'textarea' | 'date' | 'time' | 'datetime-local' | 'number' | 'url' | 'email' | 'select' | 'checkbox' | 'lines' | 'reading' | 'days' | 'permissions' | 'responsible' | 'event-picker'; required?: boolean; options?: readonly string[] };
type Resource = { title: string; singular: string; description: string; icon: LucideIcon; fields: Field[]; readOnly?: boolean; inbox?: boolean; columns?: string[]; statusOptions?: readonly string[]; categoryOptions?: readonly string[]; permission?: string };
export const statuses = ['rascunho', 'publicado', 'arquivado'];
export const overview = { title: 'Visão geral', description: 'Acompanhe as atividades da comunidade Hope.', icon: LayoutDashboard };
export const attendance = { title: 'Hopiou! (Presenças)', description: 'Gerencie as confirmações de presença da comunidade.', icon: ScanLine };
const f = (key: string, label: string, type?: Field['type'], required = false, options?: readonly string[]): Field => ({ key, label, type, required, options });
const title = f('titulo', 'Título', undefined, true);
const description = f('descricao', 'Descrição', 'textarea', true);
const status = f('status', 'Status', 'select', true, statuses);
const category = (options: readonly string[]) => f('categoria', 'Categoria', 'select', true, options);
const cover = f('imagem', 'URL da imagem', 'url');
const common = [title, description, cover, status];
const eventStatuses = ['rascunho', 'publicado', 'cancelado', 'arquivado'];
const questionStatuses = ['pendente', 'publicado', 'arquivado', 'rejeitado'];
const suggestionStatuses = ['nao_lida', 'lida', 'em_analise', 'aceita', 'concluida', 'arquivada'];
const eventCode = f('eventoCodigo', 'Vincular evento', 'event-picker');
const confirm = f('confirmacaoHabilitada', 'Habilitar confirmação de presença', 'checkbox');
const eventFields = [title, description, category(eventCategories), f('atividade', 'Atividade Hope Fit', 'select', false, fitCategories), f('data', 'Data', 'date', true), f('horario', 'Horário (Brasília)', 'time', true), f('local', 'Local', undefined, true), f('administradorId', 'Administrador responsável', 'responsible', true), f('limiteParticipantes', 'Limite de participantes', 'number'), f('prazoConfirmacao', 'Prazo para confirmar', 'datetime-local'), confirm, cover, f('status', 'Status', 'select', true, eventStatuses)];
const eventColumns = ['categoria', 'data', 'quantidadeConfirmados', 'status'];

export const resources = {
  avisos: { title: 'Avisos', singular: 'Aviso', description: 'Publique e organize os comunicados da comunidade.', icon: Megaphone, fields: [title, description, category(noticeCategories), f('prioridade', 'Prioridade', 'select', true, ['normal', 'importante', 'urgente']), f('expiraEm', 'Data de expiração (opcional)', 'date'), eventCode, f('fixado', 'Fixar aviso', 'checkbox'), confirm, f('status', 'Status', 'select', true, ['publicado','rascunho','arquivado'])] },
  eventos: { title: 'Agenda / Eventos', singular: 'Evento', description: 'Organize encontros, ações e eventos da comunidade Hope.', icon: CalendarDays, fields: eventFields, columns: eventColumns, statusOptions: eventStatuses },
  'hope-fit': { title: 'Hope Fit', singular: 'Atividade', description: 'Organize corridas, caminhadas e treinos da comunidade. Sem imagem própria, o app aplica automaticamente a foto padrão da atividade.', icon: Dumbbell, fields: eventFields.filter(({ key }) => key !== 'categoria'), columns: ['atividade', 'data', 'quantidadeConfirmados', 'status'], statusOptions: eventStatuses },
  oracoes: { title: 'Orações', singular: 'Oração', description: 'Organize e publique as orações da comunidade.', icon: HandHeart, fields: [...common, category(prayerCategories), f('texto', 'Texto da oração', 'textarea', true)] },
  liturgia: { title: 'Liturgia Diária', singular: 'Liturgia', description: 'Escreva as leituras completas de cada dia. O app prefere este conteúdo e usa o serviço automático apenas quando não houver publicação.', icon: BookOpen, fields: [title, f('data', 'Data', 'date', true), f('tempo', 'Tempo litúrgico', undefined, true), f('cor', 'Cor litúrgica', 'select', true, ['Branco', 'Vermelho', 'Verde', 'Roxo', 'Rosa', 'Preto']), f('primeiraLeitura', 'Primeira leitura', 'reading', true), f('salmo', 'Salmo responsorial', 'reading', true), f('segundaLeitura', 'Segunda leitura (opcional)', 'reading'), f('evangelho', 'Evangelho', 'reading', true), f('reflexao', 'Reflexão (opcional)', 'textarea'), f('fonte', 'Fonte (link HTTPS, opcional)', 'url'), status], columns: ['data', 'tempo', 'cor', 'status'], statusOptions: statuses },
  intencoes: { title: 'Intenções de oração', singular: 'Intenção', description: 'Acompanhe e gerencie as intenções de oração.', icon: BookHeart, fields: common, permission: 'oracoes' },
  novenas: { title: 'Novenas', singular: 'Novena', description: 'Cadastre novenas próprias do grupo. O catálogo automático já aparece no app.', icon: NotebookTabs, fields: [...common, f('introducao', 'Introdução', 'textarea', true), f('instrucoes', 'Instruções', 'textarea', true), f('dias', 'Dias da novena', 'days', true)] },
  pocket: { title: 'Hope Pocket', singular: 'Pocket', description: 'Compartilhe resumos e conteúdos dos encontros.', icon: Archive, fields: [...common, f('tema', 'Tema', undefined, true), f('data', 'Data', 'date', true), f('pregador', 'Pregador'), f('condutor', 'Condutor'), f('topicos', 'Tópicos (um por linha)', 'lines', true), f('referencias', 'Referências (uma por linha)', 'lines'), f('frases', 'Frases (uma por linha)', 'lines'), f('recados', 'Recados (um por linha)', 'lines'), f('reflexao', 'Reflexão', 'textarea', true), f('galeriaUrl', 'URL da galeria', 'url')], columns: ['tema', 'data', 'status'] },
  perguntas: { title: 'Hope Responde', singular: 'Pergunta', description: 'Publique perguntas aprovadas, responda como equipe e modere as respostas anônimas da comunidade.', icon: MessageCircleQuestion, fields: [f('resposta', 'Resposta da equipe (opcional)', 'textarea'), f('status', 'Status', 'select', true, questionStatuses)], columns: ['categoria', 'criadoEm', 'status', 'respostasComunidade'], statusOptions: questionStatuses, categoryOptions: questionCategories, inbox: true },
  sugestoes: { title: 'Sugestões Anônimas', singular: 'Sugestão', description: 'Leia e organize as sugestões da comunidade Hope.', icon: Lightbulb, fields: [f('status', 'Status', 'select', true, suggestionStatuses)], columns: ['categoria', 'criadoEm', 'status'], statusOptions: suggestionStatuses, categoryOptions: suggestionCategories, inbox: true },
  galeria: { title: 'Galeria', singular: 'Link da galeria', description: 'Cadastre apenas o link público do álbum, por exemplo, do Google Drive.', icon: GalleryHorizontalEnd, fields: [f('url', 'Link da galeria', 'url', true)], columns: ['url', 'data'], statusOptions: [] },
  notificacoes: { title: 'Notificações', singular: 'Notificação', description: 'Envie notificações à comunidade e consulte o histórico.', icon: Bell, fields: [title, f('descricao', 'Mensagem', 'textarea', true), f('destino', 'Tela de destino', 'select', true, ['inicio', 'oracao', 'agenda', 'pocket', 'mais'])], columns: ['destino', 'criadoEm'], statusOptions: [] },
  administradores: { title: 'Administradores', singular: 'Administrador', description: 'Cadastre contas, gerencie permissões e remova acessos da equipe.', icon: ShieldCheck, fields: [f('nome', 'Nome', undefined, true), f('email', 'E-mail de acesso', 'email', true), f('role', 'Papel', 'select', true, ['administrador', 'superadministrador']), f('ativo', 'Acesso ativo', 'checkbox'), f('permissoes', 'Permissões', 'permissions', false, permissions)], columns: ['email', 'role', 'ativo'], statusOptions: [] },
  auditoria: { title: 'Auditoria', singular: 'Registro', description: 'Consulte o histórico de atividades administrativas.', icon: ClipboardList, fields: [], columns: ['acao', 'recurso', 'data'], readOnly: true },
  termos: { title: 'Termos de moderação', singular: 'Termo', description: 'Gerencie termos suspeitos ou bloqueados nos envios da comunidade.', icon: ShieldAlert, fields: [f('termo', 'Termo', undefined, true), f('nivel', 'Nível', 'select', true, ['suspeito', 'bloqueado'])], columns: ['nivel', 'criadoEm'], permission: 'moderacao', statusOptions: [] },
} satisfies Record<string, Resource>;
export type ResourceKey = keyof typeof resources;
export const config = (key: ResourceKey): Resource => resources[key];
export const schemaFor = (key: ResourceKey) => {
  const name = key === 'hope-fit' ? 'eventos' : key;
  return name in schemas ? schemas[name as keyof typeof schemas] : undefined;
};
export function canAccess(profile: RecordItem, key: ResourceKey | 'inicio' | 'presencas') {
  if (key === 'inicio' || profile.role === 'superadministrador') return true;
  if (key === 'administradores') return false;
  const permission = key === 'presencas' ? key : config(key).permission ?? key;
  return Array.isArray(profile.permissoes) && profile.permissoes.includes(permission);
}
export const navGroups: { label: string; items: (ResourceKey | 'inicio' | 'presencas')[] }[] = [
  { label: 'PAINEL', items: ['inicio', 'avisos', 'eventos', 'presencas'] },
  { label: 'COMUNIDADE', items: ['oracoes', 'liturgia', 'intencoes', 'novenas', 'pocket', 'perguntas', 'sugestoes', 'hope-fit', 'galeria', 'notificacoes'] },
  { label: 'GESTÃO', items: ['administradores', 'termos', 'auditoria'] },
];
export const navLink = (key: string) => key === 'inicio' ? '/' : `/${key}`;
export const idOf = (row: RecordItem) => String(row.id ?? row.uid ?? '');
export const rowTitle = (row: RecordItem) => String(row.titulo ?? row.nome ?? row.email ?? row.texto ?? row.pergunta ?? row.termo ?? row.acao ?? 'Sem título');
export const text = (value: unknown): string => {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (Array.isArray(value)) return value.map(text).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};
export const nice = (value: unknown) => text(value).replace(/[_-]/g, ' ').replace(/^./, (c) => c.toUpperCase());
export function dateLabel(value: unknown, withTime = false) {
  if (typeof value !== 'string' || !value) return '—';
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  return Number.isNaN(date.valueOf()) ? value : new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', ...(withTime ? { timeStyle: 'short' } : {}) }).format(date);
}
