import {z} from 'zod';
import {communityAnswer,fitCategories,schemas,submission} from '../../packages/shared/src';
import {editAdmin,newAdmin} from './admin';

const base='./';
const secured=[{appCheck:[],firebase:[]}];
const pub=[{appCheck:[]}];
const standard={
  '200':{description:'Dados retornados dentro de {data}.'},
  '400':{description:'Validação falhou.'},
  '401':{description:'Token ausente ou inválido.'},
  '403':{description:'Acesso não autorizado.'},
  '404':{description:'Recurso não encontrado.'},
  '409':{description:'O estado atual não permite a operação.'},
  '422':{description:'Envio recusado pela moderação.'},
  '429':{description:'Limite de requisições excedido.'},
  '503':{description:'Integração ou conteúdo indisponível.'},
};
const listQuery=['limit','cursor','q','status','categoria'].map(name=>({name,in:'query',schema:name==='limit'?{type:'integer',minimum:1,maximum:50}:{type:'string'}}));
const dateQuery=[...listQuery,...['de','ate'].map(name=>({name,in:'query',schema:{type:'string',format:'date'}}))];
const request=(schema:z.ZodType)=>({required:true,content:{'application/json':{schema:z.toJSONSchema(schema,{io:'input'})}}});
const endpoint=(summary:string,security:unknown[]=pub,schema?:z.ZodType,parameters:unknown[]=[])=>({summary,security,responses:schema?{...standard,'201':{description:'Criação concluída.'},'202':{description:'Envio aceito para análise.'}}:standard,parameters,...(schema?{requestBody:request(schema)}:{})});
const adminId=[{name:'uid',in:'path',required:true,schema:{type:'string'}}];
const paths:Record<string,unknown>={
  '/health':{get:endpoint('Estado da Hope API',[])},
  '/auth':{get:endpoint('Sessão administrativa',secured)},
  '/administradores':{get:endpoint('Lista administradores (superadministrador)',secured,undefined,listQuery.slice(0,2)),post:endpoint('Cria administrador (Supabase; superadministrador)',secured,newAdmin)},
  '/administradores/{uid}':{patch:endpoint('Atualiza acesso e dados administrativos (superadministrador)',secured,editAdmin,adminId),delete:endpoint('Exclui uma conta (Supabase; superadministrador)',secured,undefined,adminId)},
  '/categorias':{get:endpoint('Categorias predefinidas')},
  '/liturgia':{get:endpoint('Liturgia disponível e autorizada',pub,undefined,[{name:'data',in:'query',schema:{type:'string',format:'date'}}])},
  '/evangelho':{get:endpoint('Evangelho disponível e autorizado',pub,undefined,[{name:'data',in:'query',schema:{type:'string',format:'date'}}])},
  '/leituras-diarias':{get:endpoint('Liturgia completa publicada pela equipe; sem publicação, calendário brasileiro com texto bíblico de domínio público',pub,undefined,[{name:'data',in:'query',schema:{type:'string',format:'date'}}])},
  '/novenas-automaticas':{get:endpoint('Catálogo de roteiros devocionais do Hope, ordenado pela próxima festa')},
  '/sugestoes':{post:endpoint('Envia sugestão sem cadastro',pub,submission)},
  '/presencas/iniciar':{post:endpoint('Cria referência temporária',pub,z.object({codigo:z.string()}))},
  '/presencas/status':{post:endpoint('Consulta e consome resultado',pub,z.object({referencia:z.string()}))},
  '/presencas/revisar':{post:endpoint('Consulta administrativa sem registrar presença',secured,z.object({codigo:z.string(),referencia:z.string()}))},
  '/presencas/manual':{post:endpoint('Validação manual de referência',secured,z.object({codigo:z.string(),referencia:z.string()}))},
  '/presencas/ajuste':{post:endpoint('Ajuste manual do contador',secured,z.object({codigo:z.string(),quantidadeConfirmados:z.number().int(),motivo:z.string()}))},
  '/webhooks/whatsapp':{get:endpoint('Desafio de verificação da Meta',[],undefined,['hub.mode','hub.verify_token','hub.challenge'].map(name=>({name,in:'query',required:true,schema:{type:'string'}}))),post:endpoint('Notificação assinada pela Meta',[{metaSignature:[]}],z.unknown())},
  '/admin/auditoria':{get:endpoint('Auditoria administrativa',secured,undefined,listQuery)},
  '/admin/presencas':{get:endpoint('Eventos com confirmação sob responsabilidade administrativa',secured,undefined,listQuery)},
  '/admin/responsaveis':{get:endpoint('Responsáveis ativos',secured,undefined,listQuery)},
  '/admin/eventos-vinculaveis':{get:endpoint('Próximos eventos e eventos recentes para vincular a avisos',secured)},
};
const id=[{name:'id',in:'path',required:true,schema:{type:'string'}}];
paths['/perguntas/{id}/respostas']={post:endpoint('Envia resposta anônima para moderação',pub,communityAnswer,id)};
paths['/admin/perguntas/{id}/respostas/{answerId}']={put:endpoint('Publica ou remove resposta da comunidade',secured,z.strictObject({status:z.enum(['publicado','rejeitado'])}),[...id,{name:'answerId',in:'path',required:true,schema:{type:'string'}}])};
for(const [name,schema] of [...Object.entries(schemas),['hope-fit',schemas.eventos] as const,['respostas',schemas.perguntas] as const]){
  const filters=name==='hope-fit'? [...dateQuery,{name:'atividade',in:'query',schema:{type:'string',enum:fitCategories}}]:
    ['eventos','galeria','pocket','avisos'].includes(name)?dateQuery:listQuery;
  paths[`/admin/${name}`]={get:endpoint(`Lista privada: ${name}`,secured,undefined,filters),...(!['perguntas','respostas','sugestoes'].includes(name)?{post:endpoint(`Cria: ${name}`,secured,schema)}:{})};
  if(name!=='notificacoes') paths[`/admin/${name}/{id}`]={
    put:endpoint(`Atualiza: ${name}`,secured,schema,id),
    delete:endpoint(['eventos','hope-fit'].includes(name)?`Exclui do painel: ${name} (somente superadministrador; mantém registro interno)`:`Exclui: ${name}`,secured,undefined,id),
  };
  if(!['termos','sugestoes'].includes(name)){
    if(name!=='liturgia') paths[`/${name}`]={get:endpoint(`Lista pública: ${name}`,pub,undefined,filters),...(name==='perguntas'?{post:endpoint('Envia pergunta sem cadastro',pub,submission)}:{})};
    paths[`/${name}/{id}`]={get:endpoint(`Detalhe público: ${name}`,pub,undefined,id)};
  }
}
export const openapi={openapi:'3.1.0',info:{title:'Hope API',version:'1.0.0'},servers:[{url:base}],components:{securitySchemes:{appCheck:{type:'apiKey',in:'header',name:'X-Firebase-AppCheck'},firebase:{type:'http',scheme:'bearer'},metaSignature:{type:'apiKey',in:'header',name:'X-Hub-Signature-256'}}},paths};
