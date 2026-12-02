import {createHash,randomUUID,timingSafeEqual} from 'node:crypto';
import {Timestamp,type Firestore} from 'firebase-admin/firestore';
import {Router} from 'express';
import webPush from 'web-push';
import {z} from 'zod';
import {ApiError,ok,type guards} from './http';

const devices='push_dispositivos';
const queue='push_fila';
const day=86_400_000;
const paths:Record<string,string>={inicio:'/',oracao:'/oracao',agenda:'/agenda',pocket:'/pocket',mais:'/mais'};
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
const same=(a:string,b:string)=>timingSafeEqual(Buffer.from(hash(a)),Buffer.from(hash(b)));
const token=z.string().regex(/^[a-f0-9]{64}$/);
const id=z.uuid();

export function allowedPushEndpoint(value:string) {
  try {
    const url=new URL(value);
    return url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&!url.hash&&!url.search&&url.pathname.length>1&&
      (url.hostname==='fcm.googleapis.com'||url.hostname==='updates.push.services.mozilla.com'||url.hostname.endsWith('.push.apple.com')||
        /^[a-z0-9-]+\.notify\.windows\.com$/.test(url.hostname));
  } catch {return false;}
}
const subscription=z.strictObject({
  endpoint:z.string().max(2048).refine(allowedPushEndpoint),
  keys:z.strictObject({p256dh:z.string().regex(/^[A-Za-z0-9_-]{87}$/),auth:z.string().regex(/^[A-Za-z0-9_-]{22}$/)}),
});
type Subscription=z.infer<typeof subscription>;
type Payload={title:string;body:string;path:string;tag:string};
type Job={tipo:'geral'|'lembrete';data:string;expiraEm:Timestamp;payload:Payload;inscricaoId?:string;avisoId?:string;cursor?:string;lease?:string;tentativas?:number};
const expiry=(ms:number)=>Timestamp.fromMillis(ms);
const current=(record:{expiraEm?:Timestamp}|undefined)=>!!record?.expiraEm&&record.expiraEm.toMillis()>Date.now();
const config=()=>{
  const {HOPE_VAPID_PUBLIC_KEY:publicKey,HOPE_VAPID_PRIVATE_KEY:privateKey,HOPE_VAPID_SUBJECT:subject,HOPE_PUSH_CRON_TOKEN:cronToken}=process.env;
  return publicKey&&/^[A-Za-z0-9_-]{87}$/.test(publicKey)&&privateKey&&/^[A-Za-z0-9_-]{43}$/.test(privateKey)&&subject&&/^mailto:[^\s@]+@[^\s@]+$/.test(subject)&&cronToken&&token.safeParse(cronToken).success
    ? {publicKey,privateKey,subject,cronToken} : undefined;
};
export const webPushEnabled=()=>!!config();
const unavailable=()=>new ApiError(503,'PUSH_INDISPONIVEL','As notificações ainda não foram configuradas.');

export function queueBroadcast(db:Firestore,batch:FirebaseFirestore.WriteBatch,notificationId:string,title:string,body:string,target:string){
  const now=Date.now();
  const job:Job={tipo:'geral',data:new Date(now).toISOString(),expiraEm:expiry(now+2*day),
    payload:{title,body,path:paths[target]??'/conteudo/notificacoes',tag:`aviso-${notificationId}`}};
  batch.create(db.collection(queue).doc(notificationId),job);
}

export function syncNoticePush(db:Firestore,tx:FirebaseFirestore.Transaction,avisoId:string,data:FirebaseFirestore.DocumentData,previous?:FirebaseFirestore.DocumentData){
  const job=db.collection(queue).doc(`publicacao-${avisoId}`);
  const now=Date.now(), before=Date.parse(previous?.publicadoEm);
  const marked=previous?.pushAviso===true;
  if(marked) data.pushAviso=true;
  const waiting=marked&&previous?.status==='publicado'&&before>now;
  const date=Date.parse(data.publicadoEm);
  const due=Math.max(now,date);
  const until=data.expiraEm?Date.parse(data.expiraEm):Infinity;
  if(data.status!=='publicado'||until<=due){
    if(waiting){ tx.delete(job); delete data.pushAviso; }
    return false;
  }
  // Avisos antigos já publicados não disparam por causa de uma simples edição.
  if(!webPushEnabled()||!Number.isFinite(date)||!waiting&&(marked||previous?.status==='publicado')) return false;
  const item:Job={
    tipo:'geral',avisoId,data:new Date(due).toISOString(),expiraEm:expiry(Math.min(until,due+2*day)),
    payload:{title:String(data.titulo),body:'Abra o Hope para ler o novo aviso.',path:`/conteudo/avisos/${avisoId}`,tag:`publicacao-${avisoId}`},
  };
  tx.set(job,item);
  data.pushAviso=true;
  return true;
}

type Outcome='sent'|'gone'|'retry';
async function transmit(sub:Subscription,payload:Payload,vapid:NonNullable<ReturnType<typeof config>>):Promise<Outcome>{
  if(!allowedPushEndpoint(sub.endpoint)) return 'gone';
  try{
    await webPush.sendNotification(sub,JSON.stringify(payload),{vapidDetails:vapid,TTL:3600,timeout:3000,urgency:'normal',topic:hash(payload.tag).slice(0,32)});
    return 'sent';
  } catch(error){
    const status=(error as {statusCode?:number}).statusCode;
    return status===404||status===410?'gone':'retry';
  }
}

export function webPushRouter(db:Firestore,guard:ReturnType<typeof guards>,send=transmit){
  const r=Router();
  const subs=db.collection(devices), jobs=db.collection(queue);
  const refFor=(secret:string)=>subs.doc(hash(secret));
  r.get('/push/config',(_,res)=>ok(res,{publicKey:config()?.publicKey??null}));
  r.post('/push/ativar',guard.publicGuard,async(req,res)=>{
    if(!config()) throw unavailable();
    const input=z.strictObject({segredo:token,inscricao:subscription}).parse(req.body);
    const ref=refFor(input.segredo);
    await db.runTransaction(async tx=>{
      const previous=(await tx.get(ref)).data()?.expiraEm as Timestamp|undefined;
      tx.set(ref,{inscricao:input.inscricao,expiraEm:expiry(Math.max(previous?.toMillis()??0,Date.now()+180*day))});
    });
    ok(res,{ativo:true});
  });
  r.post('/push/desativar',guard.publicGuard,async(req,res)=>{
    const input=z.strictObject({segredo:token}).parse(req.body);
    const ref=refFor(input.segredo);
    await db.runTransaction(async tx=>{
      const pending=await tx.get(jobs.where('inscricaoId','==',ref.id).limit(100));
      tx.delete(ref);
      for(const job of pending.docs) tx.delete(jobs.doc(job.id));
    });
    ok(res,{ativo:false});
  });
  r.post('/push/lembretes',guard.publicGuard,async(req,res)=>{
    if(!config()) throw unavailable();
    const input=z.strictObject({segredo:token,titulo:z.string().trim().min(1).max(120),mensagem:z.string().trim().min(1).max(240),data:z.iso.datetime()}).parse(req.body);
    const due=Date.parse(input.data), now=Date.now();
    if(due<=now||due>now+400*day) throw new ApiError(400,'LEMBRETE_DATA','Escolha um horário futuro em até 400 dias.');
    const ref=refFor(input.segredo), job=jobs.doc();
    await db.runTransaction(async tx=>{
      const saved=(await tx.get(ref)).data() as {expiraEm:Timestamp}|undefined;
      if(!current(saved)) throw new ApiError(409,'PUSH_DESATIVADO','Ative as notificações antes de criar um lembrete.');
      const pending=await tx.get(jobs.where('inscricaoId','==',ref.id).limit(25));
      if(pending.size>=25) throw new ApiError(409,'LEMBRETES_LIMITE','Cancele um lembrete antes de agendar outro.');
      const record:Job={tipo:'lembrete',data:new Date(due).toISOString(),inscricaoId:ref.id,expiraEm:expiry(due+day),
        payload:{title:input.titulo,body:input.mensagem,path:'/',tag:`lembrete-${job.id}`}};
      tx.create(job,record);
      tx.update(ref,{expiraEm:expiry(Math.max(saved!.expiraEm.toMillis(),now+180*day,due+day))});
    });
    ok(res,{id:job.id},201);
  });
  r.post('/push/cancelar-lembrete',guard.publicGuard,async(req,res)=>{
    const input=z.strictObject({segredo:token,id}).parse(req.body);
    const job=jobs.doc(input.id);
    await db.runTransaction(async tx=>{
      if((await tx.get(job)).data()?.inscricaoId===refFor(input.segredo).id) tx.delete(job);
    });
    ok(res,{});
  });
  r.post('/interno/push/processar',async(req,res)=>{
    const vapid=config();
    if(!vapid) throw unavailable();
    const credential=req.get('Authorization');
    if(!credential||!same(credential,`Bearer ${vapid.cronToken}`)) throw new ApiError(403,'PUSH_CRON','Acesso não autorizado.');
    const now=Date.now(), stamp=new Date(now).toISOString(), lease=randomUUID();
    const work=await db.runTransaction(async tx=>{
      const due=await tx.get(jobs.where('data','<=',stamp).orderBy('data').limit(12));
      for(const row of due.docs) tx.update(jobs.doc(row.id),{data:new Date(now+120_000).toISOString(),lease});
      return due.docs.map(row=>({id:row.id,job:row.data() as Job}));
    });
    const deliver=async(subId:string,payload:Payload)=>{
      const ref=subs.doc(subId);
      const snapshot=await ref.get();
      const row=snapshot.data();
      if(!current(row as {expiraEm:Timestamp}|undefined)) return 'gone';
      const outcome=await send(row!.inscricao as Subscription,payload,vapid);
      if(outcome==='gone') await db.runTransaction(async tx=>{
        const actual=(await tx.get(ref)).data();
        if(actual?.inscricao?.endpoint===row!.inscricao.endpoint) tx.delete(ref);
      });
      return outcome;
    };
    async function finish(jobId:string,patch?:Partial<Job>){
      const ref=jobs.doc(jobId);
      await db.runTransaction(async tx=>{
        if((await tx.get(ref)).data()?.lease!==lease) return;
        if(patch) tx.update(ref,patch); else tx.delete(ref);
      });
    }
    // Limita concorrência e tamanho da página; a próxima execução retoma o cursor.
    for(const group of [work.filter(x=>x.job.tipo==='lembrete'),work.filter(x=>x.job.tipo==='geral')]){
      for(let i=0;i<group.length;i+=4) await Promise.all(group.slice(i,i+4).map(async ({id:jobId,job})=>{
        if(job.avisoId){
          const notice=(await db.collection('avisos').doc(job.avisoId).get()).data();
          const now=Date.now();
          if(notice?.status!=='publicado'||(notice.expiraEm&&Date.parse(notice.expiraEm)<=now)){
            await finish(jobId);
            return;
          }
          if(Date.parse(notice.publicadoEm)>now){
            await finish(jobId,{data:new Date(notice.publicadoEm).toISOString()});
            return;
          }
          job.payload.title=String(notice.titulo);
        }
        if(job.tipo==='lembrete'&&job.inscricaoId){
          const result=await deliver(job.inscricaoId,job.payload);
          if(result==='retry'&&(job.tentativas??0)<5) await finish(jobId,{tentativas:(job.tentativas??0)+1});
          else await finish(jobId);
          return;
        }
        let page=subs.orderBy('id').limit(12);
        if(job.cursor) page=page.startAfter(job.cursor);
        const deliveries=await page.get();
        for(let a=0;a<deliveries.docs.length;a+=4) await Promise.all(deliveries.docs.slice(a,a+4).map(async device=>{
          if(await deliver(device.id,job.payload)!=='retry') return;
          const retryJob:Job={tipo:'lembrete',inscricaoId:device.id,payload:job.payload,expiraEm:job.expiraEm,...(job.avisoId?{avisoId:job.avisoId}:{}),
            data:new Date(Date.now()+120_000).toISOString(),tentativas:1};
          await jobs.doc(hash(`${jobId}:${device.id}`)).set(retryJob);
        }));
        if(deliveries.size===12) await finish(jobId,{data:new Date().toISOString(),cursor:deliveries.docs.at(-1)!.id});
        else await finish(jobId);
      }));
    }
    ok(res,{processados:work.length});
  });
  return r;
}
