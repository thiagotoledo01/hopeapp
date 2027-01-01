import {randomUUID} from 'node:crypto';
import {FieldPath,Timestamp,type Firestore,type DocumentData,type Query} from 'firebase-admin/firestore';
import {getMessaging} from 'firebase-admin/messaging';
import {Router} from 'express';
import {z} from 'zod';
import {communityAnswer,eventCanBeRemoved,eventCategories,fitCategories,noticeCategories,noticeColors,noticeExpiryDay,prayerCategories,questionCategories,suggestionCategories,schemas,submission,type Resource} from '../../packages/shared/src';
import {ApiError,emulator,guards,ok,type Admin,type Runtime} from './http';
import {moderate} from './moderation';
import {dailyReadings} from './daily-readings';
import {queueBroadcast,syncNoticePush,webPushEnabled} from './web-push';
import {automaticNovena,automaticNovenas} from './novenas';

const publicResources=['avisos','eventos','perguntas','pocket','oracoes','intencoes','novenas','galeria','notificacoes','liturgia'];
const publicFields:Record<string,readonly string[]>={
  avisos:['titulo','descricao','categoria','cor','autor','prioridade','fixado','publicadoEm','expiraEm','eventoCodigo','confirmacaoHabilitada'],
  eventos:['titulo','descricao','imagem','codigo','categoria','atividade','data','horario','inicioEm','local','responsavel','prazoConfirmacao','confirmacaoHabilitada'],
  perguntas:['texto','categoria','resposta'],
  pocket:['titulo','descricao','imagem','tema','data','pregador','condutor','topicos','referencias','frases','reflexao','recados','galeriaUrl'],
  oracoes:['titulo','descricao','imagem','categoria','texto'],
  intencoes:['titulo','descricao','imagem'],
  novenas:['titulo','descricao','imagem','introducao','instrucoes','dias'],
  galeria:['titulo','data','url'],
  liturgia:['titulo','data','tempo','cor','primeiraLeitura','salmo','segundaLeitura','evangelho','reflexao','fonte'],
  notificacoes:['titulo','descricao','destino'],
};
const listParams=z.object({limit:z.coerce.number().int().min(1).max(50).default(30),cursor:z.string().regex(/^[\w-]{1,330}$/).optional(),q:z.string().trim().max(80).optional(),status:z.string().max(32).optional(),categoria:z.string().max(60).optional(),atividade:z.enum(fitCategories).optional(),de:z.iso.date().optional(),ate:z.iso.date().optional()})
  .refine(v=>!v.de||!v.ate||v.de<=v.ate,{path:['ate'],message:'O fim precisa ser posterior ao início.'});
const idParam=z.string().regex(/^[\w-]{1,128}$/);
const timeZone=()=>process.env.HOPE_TIME_ZONE||'America/Sao_Paulo';

export function localInstant(day:string,time:string,zone=timeZone()) {
  const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const target=`${day}T${time}:00`;
  const wall=Date.parse(target+'Z');
  let guess=wall;
  for(let i=0;i<3;i++){
    const local=fmt.format(new Date(guess)).replace(' ','T')+':00';
    if(local===target) return new Date(guess).toISOString();
    guess+=wall-Date.parse(local+'Z');
  }
  throw new ApiError(400,'DATA','A data ou o horário é inválido no fuso do Hope.');
}
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:timeZone()}).format(new Date());
const projection=(db:Firestore,resource:string,id:string)=>db.collection('publicacoes').doc(resource).collection('itens').doc(id);
const source=(db:Firestore,resource:string)=>db.collection(({oracoes:'roteiros_oracao',intencoes:'intencoes_oracao',galeria:'galerias',termos:'termos_moderacao'} as Record<string,string>)[resource]??resource);
const serialize=(value:DocumentData)=>Object.fromEntries(Object.entries(value).filter(([,v])=>!(v instanceof Timestamp)));
const visible=(row:DocumentData)=> (!row.publicarApos || row.publicarApos.toMillis()<=Date.now())&&(!row.expirarApos || row.expirarApos.toMillis()>Date.now());
const canRead=(resource:string,row:DocumentData)=>(row.status==='publicado'||resource==='eventos'&&row.status==='cancelado')&&visible(row);
const notFound=()=>new ApiError(404,'NAO_ENCONTRADO','Conteúdo não encontrado.');
const eventRemoved=(row:DocumentData|undefined)=>row?.status==='excluido';
const authorizedFor=(admin:Admin,p:string)=>admin.role==='superadministrador'||admin.permissoes.includes(p as never);
type Answer = {id:string;texto:string;status:'pendente'|'publicado';criadoEm:string};
const answersOf=(row:DocumentData):Answer[]=>Array.isArray(row.respostasComunidade)?row.respostasComunidade:[];
function publicItem(resource:string,row:DocumentData){
  // Projeções antigas também passam pela lista de campos permitidos.
  if(resource==='eventos'){
    const fields=[...publicFields.eventos,'id','status','criadoEm','atualizadoEm','diaCalendario'];
    return Object.fromEntries(fields.filter(key=>row[key]!==undefined).map(key=>[key,row[key]]));
  }
  return simplify(resource,row);
}
function simplify(resource:string,row:DocumentData){
  if(resource==='avisos'){
    const {imagem,imagemUrl,capa,...rest}=row;
    return rest;
  }
  if(resource==='galeria'){
    const {id,titulo,data,url,status,criadoEm,atualizadoEm}=row;
    return {id,titulo,data,url,status,criadoEm,atualizadoEm};
  }
  return row;
}

function mirrorData(resource:string,row:DocumentData){
  if(row.status!=='publicado'&&!(resource==='eventos'&&row.status==='cancelado')) return null;
  const fields=publicFields[resource];
  if(!fields) return null;
  const data=Object.fromEntries([...fields,'status','criadoEm','atualizadoEm'].filter(field=>row[field]!==undefined).map(field=>[field,row[field]]));
  if(resource==='avisos'){
    if(data.publicadoEm) data.publicarApos=Timestamp.fromMillis(Date.parse(data.publicadoEm));
    if(data.expiraEm) data.expirarApos=Timestamp.fromMillis(Date.parse(data.expiraEm));
  }
  if(resource==='perguntas') data.respostasComunidade=answersOf(row)
    .filter(answer=>answer.status==='publicado').map(({id,texto,criadoEm})=>({id,texto,criadoEm}));
  return data;
}
export function resourcePermission(resource:string){
  return ({intencoes:'oracoes', termos:'moderacao'} as Record<string,string>)[resource]??resource;
}
const storageResource=(resource:string)=>resource==='hope-fit'?'eventos':resource==='respostas'?'perguntas':resource;
const retention=(resource:string,status:string)=>{
  if(resource!=='perguntas'&&resource!=='sugestoes') return {};
  if(resource==='perguntas'&&status==='publicado') return {};
  const days=['arquivado','arquivada','rejeitado','concluida'].includes(status)?30:180;
  return {expiraEm:Timestamp.fromMillis(Date.now()+days*86_400_000)};
};

const listOrder=(resource:string)=>resource==='eventos'?{field:'data',direction:'asc' as const}:['galeria','pocket'].includes(resource)?{field:'data',direction:'desc' as const}:resource==='avisos'?{field:'publicadoEm',direction:'desc' as const}:resource==='perguntas'?{field:'criadoEm',direction:'desc' as const}:undefined;
type DailyReadingDay={data:string;titulo:string;cor:string;origem:'equipe'|'automatica';leituras:{tipo:string;rotulo:string;referencia:string;texto:string|null}[];reflexao?:string;fonte?:string};
function manualReading(value:unknown, tipo:string, rotulo:string) {
  if(!value||typeof value!=='object') return null;
  const {referencia,texto}=value as {referencia?:unknown;texto?:unknown};
  if(typeof referencia!=='string'||!referencia.trim()||typeof texto!=='string'||!texto.trim()) return null;
  return {tipo,rotulo,referencia:referencia.trim(),texto:texto.trim()};
}
/** Prefere a liturgia escrita pela equipe; o serviço automático é apenas reserva. */
function manualDailyReading(row:DocumentData,data:string):DailyReadingDay|null {
  const leituras=[
    manualReading(row.primeiraLeitura,'leitura','Primeira leitura'),
    manualReading(row.salmo,'salmo','Salmo responsorial'),
    manualReading(row.segundaLeitura,'leitura','Segunda leitura'),
    manualReading(row.evangelho,'evangelho','Evangelho'),
  ].filter((item):item is NonNullable<typeof item>=>!!item);
  if(!leituras.length) return null;
  return {
    data,titulo:typeof row.titulo==='string'?row.titulo:'Liturgia Diária',cor:typeof row.cor==='string'?row.cor:'',
    origem:'equipe',leituras,
    ...(typeof row.reflexao==='string'&&row.reflexao.trim()?{reflexao:row.reflexao.trim()}:{}),
    ...(typeof row.fonte==='string'&&row.fonte.trim()?{fonte:row.fonte.trim()}:{}),
  };
}
const shiftDay=(day:string,days:number)=>new Date(Date.parse(`${day}T00:00:00Z`)+days*86_400_000).toISOString().split('T')[0];
async function list(query:Query, input:unknown, displayable:(row:DocumentData)=>boolean=()=>true, order?:{field:string,direction:'asc'|'desc'}) {
  const {limit,cursor,q,status,categoria,atividade,de,ate}=listParams.parse(input);
  const search=q?.toLocaleLowerCase('pt-BR');
  const noticeCalendar=order?.field==='publicadoEm'&&!!(de||ate);
  const calendarFormat=noticeCalendar?new Intl.DateTimeFormat('sv-SE',{timeZone:timeZone()}):undefined;
  if(de||ate){
    if(!noticeCalendar&&order?.field!=='data') throw new ApiError(400,'PERIODO','Filtro de período indisponível para este conteúdo.');
    if(noticeCalendar){
      // ISO timestamps may retain an explicit offset. Fetch a padded date range, then check the Hope calendar day.
      if(de) query=query.where('publicadoEm','>=',shiftDay(de,-2));
      if(ate) query=query.where('publicadoEm','<=',shiftDay(ate,3));
    }else{
      if(de) query=query.where('data','>=',de);
      if(ate) query=query.where('data','<=',ate);
    }
  }
  let ordered=order?query.orderBy(order.field,order.direction).orderBy(FieldPath.documentId(),order.direction):query.orderBy(FieldPath.documentId());
  if(cursor){
    if(order){
      const decoded=Buffer.from(cursor,'base64url').toString();
      const [value,id,...more]=decoded.split('|');
      if(!id||more.length||!idParam.safeParse(id).success||!(order.field==='data'?z.iso.date():z.iso.datetime({offset:true})).safeParse(value).success) throw new ApiError(400,'CURSOR','Cursor inválido.');
      ordered=ordered.startAfter(value,id);
    }else{
      ordered=ordered.startAfter(idParam.parse(cursor));
    }
  }
  const page=await ordered.limit(Math.min(limit*5+1,251)).get();
  const items:(DocumentData&{id:string})[]=[];
  let nextCursor=null;
  for(let i=0;i<page.docs.length;i++){
    const doc=page.docs[i];
    const row=doc.data();
    nextCursor=order?Buffer.from(`${row[order.field]}|${doc.id}`).toString('base64url'):doc.id;
    const publication=calendarFormat?Date.parse(row.publicadoEm):NaN;
    const diaCalendario=calendarFormat&&Number.isFinite(publication)?calendarFormat.format(publication):undefined;
    if(noticeCalendar&&(!diaCalendario||(de&&diaCalendario<de)||(ate&&diaCalendario>ate))) continue;
    if(displayable(row)&&(!status||row.status===status)&&(!categoria||row.categoria===categoria)&&(!atividade||row.atividade===atividade)&&
      (!search||[row.titulo,row.descricao,row.texto,row.codigo,row.eventoCodigo,row.categoria].some(v=>typeof v==='string'&&v.toLocaleLowerCase('pt-BR').includes(search)))) items.push({...serialize(row),id:doc.id,...(diaCalendario?{diaCalendario}:{})});
    if(items.length>=limit) return {items,nextCursor:i+1<page.docs.length||page.size===Math.min(limit*5+1,251)?nextCursor:null};
  }
  return {items,nextCursor:page.size===Math.min(limit*5+1,251)?nextCursor:null};
}

export function contentRouter(db:Firestore,guard:ReturnType<typeof guards>,runtime?:Runtime){
  const r=Router();
  r.get('/categorias',guard.publicGuard,(_req,res)=>ok(res,{eventos:eventCategories,hopeFit:fitCategories,avisos:noticeCategories,oracoes:prayerCategories,perguntas:questionCategories,sugestoes:suggestionCategories}));
  r.get('/novenas-automaticas',guard.publicGuard,(_req,res)=>{
    res.set('Cache-Control','public, max-age=300');
    ok(res,{items:automaticNovenas(today()),nextCursor:null});
  });
  r.get('/leituras-diarias',guard.publicGuard,async(req,res)=>{
    const day=z.iso.date().parse(req.query.data??today());
    const manual=await projection(db,'liturgia',day).get();
    const manualData=manual.data();
    if(manualData&&canRead('liturgia',manualData)){
      const written=manualDailyReading(manualData,day);
      if(written){res.set('Cache-Control','private, max-age=300');ok(res,written);return;}
    }
    let readings:Awaited<ReturnType<typeof dailyReadings>>;
    try{readings=await dailyReadings(day);}
    catch{throw new ApiError(503,'LEITURAS_INDISPONIVEIS','Não foi possível buscar as leituras agora. Tente novamente em instantes.');}
    res.set('Cache-Control','private, max-age=300');
    ok(res,readings?{...readings,origem:'automatica'}:null);
  });
  r.get(['/liturgia','/evangelho'],guard.publicGuard,async(req,res)=>{
    const day=z.iso.date().parse(req.query.data??today());
    const doc=await projection(db,'liturgia',day).get();
    const data=doc.data();
    res.set('Cache-Control','private, max-age=300');
    if(!data||!canRead('liturgia',data)){ok(res,null);return;}
    ok(res,req.path==='/evangelho'?{...data.evangelho,data:day,reflexao:data.reflexao,fonte:data.fonte}:serialize(data));
  });
  r.get('/admin/responsaveis',guard.authorize(),async(req,res)=>{
    const actor=res.locals.admin as Admin;
    if(!['eventos','hope-fit','presencas'].some(p=>authorizedFor(actor,p))) throw new ApiError(403,'PERMISSAO','Você não tem acesso aos responsáveis.');
    const page=await list(db.collection('administradores'),req.query,row=>row.ativo===true);
    ok(res,{...page,items:page.items.map((item:Record<string,unknown>)=>({id:item.id,uid:item.id,nome:item.nome}))});
  });
  r.get('/admin/presencas',guard.authorize('presencas'),async(req,res)=>{
    const events=source(db,'eventos');
    const page=await list(events,req.query,row=>!eventRemoved(row)&&row.confirmacaoHabilitada===true);
    ok(res,{...page,items:page.items.map(row=>{
      const {id,codigo,titulo,data,horario,status,responsavel,administradorId,prazoConfirmacao,quantidadeConfirmados,limiteParticipantes}=row as DocumentData;
      return {id,codigo,titulo,data,horario,status,responsavel,administradorId,prazoConfirmacao,quantidadeConfirmados,limiteParticipantes};
    })});
  });
  r.get('/admin/eventos-vinculaveis',guard.authorize('avisos'),async(_req,res)=>{
    const now=today();
    const events=db.collection('publicacoes').doc('eventos').collection('itens');
    const visibleEvent=(row:DocumentData)=>row.status==='publicado'&&canRead('eventos',row);
    const [upcoming,recent]=await Promise.all([
      list(events,{de:now,limit:50},visibleEvent,listOrder('eventos')),
      list(events,{ate:shiftDay(now,-1),limit:50},visibleEvent,{field:'data',direction:'desc'}),
    ]);
    ok(res,{items:[...upcoming.items,...recent.items].map((event:DocumentData)=>({
      id:event.id,codigo:event.codigo??event.id,titulo:event.titulo,data:event.data,confirmacaoHabilitada:event.confirmacaoHabilitada===true,
    }))});
  });
  for(const path of ['/perguntas','/sugestoes']){
    r.post(path,guard.publicGuard,async(req,res)=>{
      const data=submission.parse(req.body);
      const allowed=path==='/perguntas'?questionCategories:suggestionCategories;
      if(data.categoria&&!(allowed as readonly string[]).includes(data.categoria)) throw new ApiError(400,'CATEGORIA','Selecione uma categoria válida.');
      const stored=await source(db,'termos').limit(250).get();
      const cleaned=moderate(data.texto,stored.docs.map(doc=>doc.data() as {termo:string;nivel:string}));
      const status=path==='/perguntas'?'pendente':'nao_lida';
      await source(db,path.slice(1)).add({...data,...cleaned,status,...retention(path.slice(1),status),criadoEm:new Date().toISOString()});
      ok(res,{status},202);
    });
  }
  r.post('/perguntas/:id/respostas',guard.publicGuard,async(req,res)=>{
    const id=idParam.parse(req.params.id);
    const {texto}=communityAnswer.parse(req.body);
    const terms=await source(db,'termos').limit(250).get();
    const cleaned=moderate(texto,terms.docs.map(doc=>doc.data() as {termo:string;nivel:string}));
    await db.runTransaction(async tx=>{
      const ref=source(db,'perguntas').doc(id);
      const question=(await tx.get(ref)).data();
      if(!question||question.status!=='publicado') throw notFound();
      const answers=answersOf(question);
      if(answers.length>=50||answers.filter(answer=>answer.status==='pendente').length>=15) throw new ApiError(409,'FILA','Esta pergunta não está aceitando novas respostas agora.');
      if(answers.some(answer=>answer.texto===cleaned.texto)) throw new ApiError(409,'RESPOSTA_REPETIDA','Essa resposta já foi recebida.');
      tx.update(ref,{respostasComunidade:[...answers,{id:randomUUID(),texto:cleaned.texto,status:'pendente',criadoEm:new Date().toISOString()}]});
    });
    ok(res,{status:'pendente'},202);
  });
  r.put('/admin/perguntas/:id/respostas/:answerId',guard.authorize('perguntas'),async(req,res)=>{
    const id=idParam.parse(req.params.id),answerId=z.uuid().parse(req.params.answerId);
    const {status}=z.strictObject({status:z.enum(['publicado','rejeitado'])}).parse(req.body);
    const actor=res.locals.admin as Admin;
    const terms=await source(db,'termos').limit(250).get();
    const answers=await db.runTransaction(async tx=>{
      const ref=source(db,'perguntas').doc(id);
      const question=(await tx.get(ref)).data();
      if(!question||question.status!=='publicado') throw notFound();
      const current=answersOf(question), answer=current.find(entry=>entry.id===answerId);
      if(!answer) throw notFound();
      if(status==='publicado') moderate(answer.texto,terms.docs.map(doc=>doc.data() as {termo:string;nivel:string}));
      const next:Answer[]=status==='publicado'?current.map(entry=>entry.id===answerId?{...entry,status:'publicado'}:entry):current.filter(entry=>entry.id!==answerId);
      tx.update(ref,{respostasComunidade:next});
      tx.set(projection(db,'perguntas',id),mirrorData('perguntas',{...question,respostasComunidade:next})!);
      tx.create(source(db,'auditoria').doc(),{administradorId:actor.uid,acao:`resposta_${status}`,recurso:'perguntas',id:answerId,data:new Date().toISOString()});
      return next;
    });
    ok(res,{items:answers});
  });
  r.get('/admin/:resource',async(req,res,next)=>{
    const requested=String(req.params.resource),resource=storageResource(requested);
    if(!Object.hasOwn(schemas,resource)&&resource!=='auditoria') return next(notFound());
    return guard.authorize(resourcePermission(requested==='respostas'?'perguntas':requested))(req,res,next);
  },async(req,res)=>{
    const requested=String(req.params.resource),resource=storageResource(requested);
    const page=await list(source(db,resource),req.query,row=>(resource!=='eventos'||!eventRemoved(row))&&(requested!=='hope-fit'||row.categoria==='Hope Fit'),listOrder(resource));
    ok(res,{...page,items:page.items.map(row=>simplify(resource,row))});
  });
  const writeGate=(method:'POST'|'PUT'|'DELETE')=>[
    async (req:import('express').Request,res:import('express').Response,next:import('express').NextFunction)=>{
      const requested=String(req.params.resource),resource=storageResource(requested);
      if(!Object.hasOwn(schemas,resource)) return next(notFound());
      const permission=resourcePermission(requested==='respostas'?'perguntas':requested);
      return guard.authorize(permission)(req,res,next);
    },
    async(req:import('express').Request,res:import('express').Response)=>{
      const requested=String(req.params.resource),resource=storageResource(requested) as Resource;
      const actor=res.locals.admin as Admin;
      const collection=source(db,resource);
      if(method==='DELETE'&&resource==='eventos'&&actor.role!=='superadministrador'){
        throw new ApiError(403,'PERMISSAO','Somente o superadministrador pode excluir eventos.');
      }
      const input=method==='DELETE'?null:schemas[resource].parse(requested==='hope-fit'?{...req.body,categoria:'Hope Fit'}:req.body) as DocumentData;
      if(method==='POST'&&(resource==='perguntas'||resource==='sugestoes')) throw notFound();
      if(resource==='notificacoes'){
        if(method!=='POST'||!input) throw notFound();
        const web=runtime?.provider==='supabase';
        if(web&&!webPushEnabled()) throw new ApiError(503,'PUSH_INDISPONIVEL','Configure as notificações Web Push antes de enviar.');
        if(!web&&emulator()) throw new ApiError(503,'FCM_INDISPONIVEL','O FCM não é emulado. Use um projeto Firebase de testes para um disparo real.');
        const id=collection.doc().id;
        if(!web) await getMessaging().send({topic:'hope-geral',notification:{title:input.titulo,body:input.descricao},data:{destino:input.destino}});
        const item={...input,status:'publicado',criadoEm:new Date().toISOString()};
        const batch=db.batch();
        batch.set(collection.doc(id),item);
        batch.set(projection(db,resource,id),item);
        if(web) queueBroadcast(db,batch,id,input.titulo,input.descricao,input.destino);
        batch.create(source(db,'auditoria').doc(),{administradorId:actor.uid,acao:'notificar',recurso:resource,id,data:new Date().toISOString()});
        await batch.commit();
        ok(res,{...item,id,...(web?{enfileirado:true}: {})},201);return;
      }
      const out=await db.runTransaction(async tx=>{
        const now=new Date().toISOString();
        const year=today().slice(0,4);
        const sequence=db.doc(`configuracoes/eventos_${year}`);
        const requestedId=method==='POST'
          ? resource==='eventos'?`HOPE-${year}-${String(((await tx.get(sequence)).data()?.ultimo??0)+1).padStart(4,'0')}`
            : resource==='liturgia'?input?.data:collection.doc().id
          : idParam.parse(req.params.id);
        const id=idParam.parse(requestedId);
        const doc=collection.doc(id);
        const previous=(await tx.get(doc)).data();
        if(method==='POST'&&previous) throw new ApiError(409,'EXISTE','Já existe conteúdo com este identificador.');
        if(method!=='POST'&&!previous) throw notFound();
        if(resource==='eventos'&&eventRemoved(previous)){
          if(method==='DELETE') return {id};
          throw notFound();
        }
        if(requested==='hope-fit'&&previous&&previous.categoria!=='Hope Fit') throw notFound();
        if(resource==='eventos'&&previous?.categoria==='Hope Fit'&&!authorizedFor(actor,'hope-fit')) throw new ApiError(403,'PERMISSAO','Você não gerencia o Hope Fit.');
        const pub=projection(db,resource,id);
        let enfileirado=false;
        if(method==='DELETE'){
          if(resource==='eventos'){
            if(!eventCanBeRemoved(previous?.status,previous?.inicioEm,Date.parse(now))){
              throw new ApiError(409,'EVENTO_FUTURO','Este evento ainda não ocorreu. Para retirá-lo da agenda, cancele ou arquive.');
            }
            const linked=await tx.get(db.collection('publicacoes').doc('avisos').collection('itens').where('eventoCodigo','==',id));
            if(linked.docs.some(notice=>{
              const data=notice.data();
              return data.status==='publicado'&&(!data.expirarApos||data.expirarApos.toMillis()>Date.parse(now));
            })) throw new ApiError(409,'AVISO_VINCULADO','Desvincule o evento do aviso publicado ou arquive o aviso antes de excluir.');
            tx.update(doc,{status:'excluido',statusAnterior:previous?.status,excluidoEm:now,atualizadoEm:now});
          }else{
            tx.delete(doc);
          }
          tx.delete(pub);
        }else if(input){
          const data:DocumentData={...input,criadoEm:previous?.criadoEm??now,atualizadoEm:now};
          if(resource==='perguntas'||resource==='sugestoes') Object.assign(data,{texto:previous?.texto,...(previous?.categoria?{categoria:previous.categoria}:{}),moderacao:previous?.moderacao,...retention(resource,input.status)});
          if(resource==='perguntas'&&input.status==='publicado'){
            moderate(String(data.texto));
            if(data.resposta) moderate(String(data.resposta));
          }
          if(resource==='perguntas'&&previous) data.respostasComunidade=answersOf(previous);
          if(resource==='intencoes'&&input.status==='publicado'){
            moderate(String(data.titulo));
            moderate(String(data.descricao));
          }
          if(resource==='liturgia'&&id!==input.data) throw new ApiError(400,'DATA_IMUTAVEL','Crie outra publicação para mudar a data.');
          if(resource==='avisos'){
            if(previous&&!Object.hasOwn(req.body,'status')) data.status=previous.status;
            data.cor=noticeColors[input.categoria as keyof typeof noticeColors];
            data.autor=previous?.autor??actor.nome;
            const alreadyPublished=previous?.status==='publicado'&&Date.parse(previous.publicadoEm)<=Date.parse(now);
            data.publicadoEm=data.status==='publicado'&&!alreadyPublished?now:previous?.publicadoEm??now;
            if(z.iso.date().safeParse(data.expiraEm).success) {
              data.expiraEm=data.expiraEm===noticeExpiryDay(previous?.expiraEm,timeZone()) ? previous?.expiraEm : localInstant(shiftDay(data.expiraEm,1),'00:00');
            }
            if(data.expiraEm&&Date.parse(data.expiraEm)<=Date.parse(data.publicadoEm)){
              throw new ApiError(400,'EXPIRACAO','A expiração deve ser posterior à publicação.');
            }
            if(input.eventoCodigo){
              const event=(await tx.get(source(db,'eventos').doc(input.eventoCodigo))).data();
              if(!event||eventRemoved(event)||(input.eventoCodigo!==previous?.eventoCodigo&&event.status!=='publicado')||
                (input.confirmacaoHabilitada&&(!event.confirmacaoHabilitada||(data.status==='publicado'&&event.status!=='publicado')))) throw new ApiError(400,'EVENTO','Vincule um evento publicado e, se precisar, com confirmação habilitada.');
            }
          }
          if(resource==='galeria') Object.assign(data,{titulo:previous?.titulo??'Galeria do Hope',data:previous?.data??today(),status:previous?.status??'publicado'});
          if(resource==='eventos'){
            if(data.categoria==='Hope Fit'&&!authorizedFor(actor,'hope-fit')) throw new ApiError(403,'PERMISSAO','Você não gerencia o Hope Fit.');
            const responsible=(await tx.get(db.collection('administradores').doc(data.administradorId))).data();
            if(!responsible?.ativo) throw new ApiError(400,'RESPONSAVEL','Selecione um administrador ativo.');
            data.responsavel=responsible.nome;
            data.codigo=id;
            data.quantidadeConfirmados=previous?.quantidadeConfirmados??0;
            data.inicioEm=localInstant(data.data,data.horario);
            if(data.limiteParticipantes&&data.limiteParticipantes<data.quantidadeConfirmados) throw new ApiError(409,'CAPACIDADE','O limite não pode ser menor que o contador atual.');
            if(data.prazoConfirmacao&&Date.parse(data.prazoConfirmacao)>Date.parse(data.inicioEm)) throw new ApiError(400,'PRAZO','O prazo deve terminar até o início do evento.');
            if(method==='POST') tx.set(sequence,{ultimo:Number(id.split('-').at(-1))});
          }
          const mirror=mirrorData(resource,data);
          if(resource==='avisos'&&runtime?.provider==='supabase') enfileirado=syncNoticePush(db,tx,id,data,previous);
          tx.set(doc,data);
          if(mirror&&publicResources.includes(resource)) tx.set(pub,mirror);else tx.delete(pub);
        }
        tx.create(source(db,'auditoria').doc(),{administradorId:actor.uid,acao:method,recurso:resource,id,data:now});
        return {id,...(enfileirado?{enfileirado:true}: {})};
      });
      ok(res,out,method==='POST'?201:200);
    }
  ] as const;
  r.post('/admin/:resource',...writeGate('POST'));
  r.put('/admin/:resource/:id',...writeGate('PUT'));
  r.delete('/admin/:resource/:id',...writeGate('DELETE'));
  r.get('/:resource/:id',guard.publicGuard,async(req,res)=>{
    const requested=String(req.params.resource),resource=storageResource(requested);
    if(!publicResources.includes(resource)) throw notFound();
    const id=idParam.parse(req.params.id);
    if(resource==='novenas'){
      const automatic=automaticNovena(id);
      if(automatic){ok(res,automatic);return;}
    }
    const data=(await projection(db,resource,id).get()).data();
    if(!data||!canRead(resource,data)||(requested==='hope-fit'&&data.categoria!=='Hope Fit')) throw notFound();
    ok(res,publicItem(resource,{...serialize(data),id}));
  });
  r.get('/:resource',guard.publicGuard,async(req,res)=>{
    const requested=String(req.params.resource),resource=storageResource(requested);
    if(!publicResources.includes(resource)) throw notFound();
    const page=await list(db.collection('publicacoes').doc(resource).collection('itens'),req.query,row=>canRead(resource,row)&&(requested!=='hope-fit'||row.categoria==='Hope Fit'),listOrder(resource));
    ok(res,{...page,items:page.items.map(row=>{
      if(resource==='perguntas'){
        const {respostasComunidade,...summary}=row;
        return {...summary,quantidadeRespostasComunidade:Array.isArray(respostasComunidade)?respostasComunidade.length:0};
      }
      return publicItem(resource,row);
    })});
  });
  return r;
}
