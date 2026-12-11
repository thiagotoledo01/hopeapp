import {z} from 'zod';
export {brand, tokens, spacing} from './design';

export const permissions = ['avisos','eventos','presencas','perguntas','sugestoes','pocket','novenas','oracoes','galeria','hope-fit','notificacoes','liturgia','moderacao','auditoria'] as const;
export type Permission = typeof permissions[number];
export const eventCategories = ['Encontros Hope','Voluntariados','Visitas a instituições','Hope Fit','Celebrações','Outros compromissos'] as const;
export const fitCategories = ['Corridas','Treinos coletivos na academia','Caminhadas','Terço caminhando','Ciclismo ecológico'] as const;
export const prayerCategories = ['Louvor','Agradecimento','Perdão','Pedido','Intercessão','Oração da manhã','Oração da noite','Adoração','Momentos difíceis'] as const;
export const questionCategories = ['Igreja Católica','Bíblia','Fé','Sacramentos','Doutrina','Orações','Grupo Hope'] as const;
export const suggestionCategories = ['Temas de encontros','Atividades','Voluntariados','Melhorias no aplicativo','Hope Fit','Outros assuntos'] as const;
export const noticeCategories = ['Geral','Oração','Evento','Voluntariado','Hope Fit'] as const;
export const noticeColors = {Geral:'cyan',Oração:'purple',Evento:'amber',Voluntariado:'lime','Hope Fit':'lime'} as const;

const text = (max: number) => z.string().trim().min(1).max(max);
const name = text(140);
const description = text(6000);
const https = z.url({protocol:/^https$/}).max(1000).refine(value => {
  const url = new URL(value);
  return !url.username && !url.password;
}, 'Use um link HTTPS sem credenciais.');
const date = z.iso.date();
const instant = z.iso.datetime({offset:true});
const code = z.string().regex(/^HOPE-\d{4}-\d{4,}$/);
const status = z.enum(['rascunho','publicado','arquivado']).default('rascunho');
const common = {titulo:name,descricao:description,status,imagem:https.optional()};
const reading = z.strictObject({referencia:text(160),texto:text(16000)});
const announcement = z.strictObject({
  titulo:name,descricao:description,status:z.enum(['publicado','rascunho','arquivado']).default('publicado'),categoria:z.enum(noticeCategories),autor:name.optional(),prioridade:z.enum(['normal','importante','urgente']).default('normal'),
  fixado:z.boolean().default(false),expiraEm:z.union([date,instant]).optional(),eventoCodigo:code.optional(),
  confirmacaoHabilitada:z.boolean().default(false),
}).refine(v => !v.confirmacaoHabilitada || v.eventoCodigo, {message:'Vincule um evento para habilitar a confirmação.',path:['eventoCodigo']});
const event = z.strictObject({
  ...common, status:z.enum(['rascunho','publicado','cancelado','arquivado']).default('rascunho'),
  categoria:z.enum(eventCategories), atividade:z.enum(fitCategories).optional(),data:date,
  horario:z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/), local:text(250), administradorId:text(128),
  responsavel:name.optional(), limiteParticipantes:z.number().int().min(1).max(100000).optional(),
  prazoConfirmacao:instant.optional(),confirmacaoHabilitada:z.boolean().default(false),
}).refine(v=>v.categoria!=='Hope Fit'||v.atividade,{message:'Escolha o tipo de atividade.',path:['atividade']});
export const submission = z.strictObject({texto:z.string().trim().min(10).max(500), categoria:text(60).optional()});
export const communityAnswer = submission.pick({texto:true});
export function noticeExpiryDay(value:unknown, zone='America/Sao_Paulo'){
  if(typeof value!=='string') return '';
  if(date.safeParse(value).success) return value;
  const end=Date.parse(value);
  return Number.isFinite(end)?new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(end-1):'';
}
export function eventCanBeRemoved(status:unknown,inicioEm:unknown,now=Date.now()){
  return status==='rascunho'||(typeof inicioEm==='string'&&Date.parse(inicioEm)<=now);
}
export const schemas = {
  avisos:announcement,
  eventos:event,
  pocket:z.strictObject({...common,tema:name,data:date,pregador:name.optional(),condutor:name.optional(),topicos:z.array(text(1000)).min(1).max(25),referencias:z.array(text(160)).max(30).default([]),frases:z.array(text(500)).max(20).default([]),reflexao:description,recados:z.array(text(500)).max(20).default([]),galeriaUrl:https.optional()}),
  oracoes:z.strictObject({...common,categoria:z.enum(prayerCategories),texto:text(16000)}),
  intencoes:z.strictObject(common),
  novenas:z.strictObject({...common,introducao:description,instrucoes:description,dias:z.array(z.strictObject({oracao:description,reflexao:description})).min(1).max(31)}),
  galeria:z.strictObject({url:https}),
  perguntas:z.strictObject({resposta:text(6000).optional(),status:z.enum(['pendente','publicado','arquivado','rejeitado'])}),
  sugestoes:z.strictObject({status:z.enum(['nao_lida','lida','em_analise','aceita','concluida','arquivada'])}),
  liturgia:z.strictObject({titulo:name,data:date,tempo:name,cor:name,primeiraLeitura:reading,salmo:reading,segundaLeitura:reading.optional(),evangelho:reading,reflexao:description.optional(),fonte:https.optional(),status}),
  termos:z.strictObject({termo:z.string().trim().min(3).max(40),nivel:z.enum(['suspeito','bloqueado'])}),
  notificacoes:z.strictObject({titulo:name,descricao:text(250),destino:z.enum(['inicio','oracao','agenda','pocket','mais']).default('inicio')}),
};
export type Resource = keyof typeof schemas;
export type ApiItem = {id:string;titulo?:string;descricao?:string;status?:string;[key:string]:unknown};
export type ApiList<T=ApiItem> = {items:T[];nextCursor:string|null};
