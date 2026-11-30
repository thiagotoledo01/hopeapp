import {randomBytes,randomUUID} from 'node:crypto';
import {FieldPath,type Firestore} from 'firebase-admin/firestore';
import {Router} from 'express';
import {z} from 'zod';
import {adminGrant,ApiError,ok,guards,firebaseIdentity,type RuntimeAuth,type Admin} from './http';

const name=z.string().trim().min(2).max(100);
const email=z.string().trim().toLowerCase().pipe(z.email().max(254));
export const newAdmin=adminGrant.extend({nome:name,email});
export const editAdmin=adminGrant.extend({nome:name.optional(),email:email.optional()});
type Grant=z.infer<typeof adminGrant>;
const initialPassword=()=>randomBytes(32).toString('base64url')+'aA9!';
const id=z.string().regex(/^[\w-]{1,128}$/);

export async function setGrant(db:Firestore,uid:string,grant:Grant,by:string, allowInitial=false,auth:RuntimeAuth=firebaseIdentity,profile?:{nome?:string;email?:string},creation=false){
  await auth.requireUser(uid);
  if(profile?.email&&!auth.accounts) throw new ApiError(409,'AUTH_LEGADO','A edição de e-mail exige o modo Supabase.');
  const ref=db.collection('administradores').doc(uid);
  const change=randomUUID();
  const previous=await db.runTransaction(async tx=>{
    const record=(await tx.get(ref)).data();
    if(!record) throw new ApiError(404,'ADMIN','Administrador não encontrado.');
    if(record.inicial&&!allowInitial) throw new ApiError(403,'ADMIN_INICIAL','Essa conta só pode ser gerenciada pelo procedimento autorizado.');
    if(record.exclusaoPendente) throw new ApiError(409,'EXCLUSAO_PENDENTE','Finalize a exclusão desta conta.');
    if((record.bloqueioAlteracao?.ate??0)>Date.now()) throw new ApiError(409,'ALTERACAO_EM_CURSO','Há outra alteração em andamento. Tente novamente mais tarde.');
    tx.update(ref,{ativo:false,bloqueioAlteracao:{id:change,ate:Date.now()+180_000}});
    return {ativo:record.ativo===true};
  });
  const allowed=[...new Set(grant.permissoes)];
  let authChanged=false;
  let emailChanged=false;
  try{
    if(profile?.email&&auth.accounts&&profile.email!==(await auth.accounts.email(uid))?.toLowerCase()){
      await auth.accounts.updateEmail(uid,profile.email,initialPassword());
      authChanged=true;
      emailChanged=true;
    }
    // Rejeições de e-mail duplicado ocorrem antes de mudar permissões/estado Auth.
    authChanged=true;
    if(!grant.ativo) await auth.disable(uid,true);
    await auth.claims(uid,grant.ativo?{hopeRole:grant.role,hopePermissions:allowed}:null);
    await auth.revoke?.(uid);
    if(grant.ativo) await auth.disable(uid,false);
    await db.runTransaction(async tx=>{
      if((await tx.get(ref)).get('bloqueioAlteracao.id')!==change) throw new ApiError(409,'ALTERACAO_EM_CURSO','A alteração foi substituída.');
      tx.update(ref,{...grant,...(profile?.nome!==undefined?{nome:profile.nome}:{}),permissoes:allowed,bloqueioAlteracao:null,sessaoValidaDesde:Date.now()});
      tx.create(db.collection('auditoria').doc(),{administradorId:by,acao:creation?'criar':profile?'editar':'permissoes',recurso:'administradores',id:uid,data:new Date().toISOString()});
    });
  }catch(error){
    await db.runTransaction(async tx=>{
      if((await tx.get(ref)).get('bloqueioAlteracao.id')===change) {
        const knownNoAuthChange=!authChanged&&error instanceof ApiError&&error.code==='EMAIL_EM_USO';
        tx.update(ref,{bloqueioAlteracao:null,...(knownNoAuthChange?{ativo:previous.ativo}:{})});
      }
    });
    throw error;
  }
  return {emailChanged};
}

export async function createAdmin(db:Firestore,input:z.infer<typeof newAdmin>,by:string,auth:RuntimeAuth,inicial=false){
  if(!auth.accounts) throw new ApiError(409,'AUTH_LEGADO','A criação pelo painel exige o modo Supabase.');
  const {nome,email,...grant}=input;
  const uid=await auth.accounts.create(email,initialPassword());
  const ref=db.collection('administradores').doc(uid);
  let recordCreated=false;
  try{
    await ref.create({nome,inicial,...grant,ativo:false});
    recordCreated=true;
    await setGrant(db,uid,grant,by,inicial,auth,undefined,true);
  } catch(error) {
    // Uma falha parcial nunca concede acesso: o registro inicia inativo.
    await auth.accounts.remove(uid).catch(()=>{});
    if(recordCreated) await ref.delete().catch(()=>{});
    throw error;
  }
  return uid;
}

async function deleteAdmin(db:Firestore,uid:string,by:string,auth:RuntimeAuth){
  if(!auth.accounts) throw new ApiError(409,'AUTH_LEGADO','A exclusão pelo painel exige o modo Supabase.');
  const ref=db.collection('administradores').doc(uid);
  const events=db.collection('eventos').where('administradorId','==',uid);
  await db.runTransaction(async tx=>{
    const record=(await tx.get(ref)).data();
    if(!record) throw new ApiError(404,'ADMIN','Administrador não encontrado.');
    if(record.inicial) throw new ApiError(403,'ADMIN_INICIAL','A conta inicial é protegida.');
    if((record.bloqueioAlteracao?.ate??0)>Date.now()) throw new ApiError(409,'ALTERACAO_EM_CURSO','Há outra alteração em andamento. Tente novamente mais tarde.');
    const assigned=await tx.get(events);
    if(assigned.docs.some(doc=>{
      const {status,inicioEm}=doc.data();
      return !['arquivado','cancelado'].includes(status) && (!Number.isFinite(Date.parse(inicioEm))||Date.parse(inicioEm)>=Date.now());
    })) throw new ApiError(409,'ADMIN_EVENTOS','Reatribua os eventos futuros desta pessoa antes de excluir a conta.');
    tx.update(ref,{ativo:false,exclusaoPendente:true,sessaoValidaDesde:Date.now()});
  });
  await auth.accounts.remove(uid);
  await db.runTransaction(async tx=>{
    if(!(await tx.get(ref)).exists) return;
    tx.delete(ref);
    tx.delete(db.collection('integracoes_whatsapp').doc(uid));
    tx.create(db.collection('auditoria').doc(),{administradorId:by,acao:'excluir',recurso:'administradores',id:uid,data:new Date().toISOString()});
  });
}

export function adminRouter(db:Firestore,guard:ReturnType<typeof guards>,identity?:RuntimeAuth){
  const r=Router();
  r.get('/auth',guard.authorize(),(_req,res)=>ok(res,res.locals.admin));
  r.get('/administradores',guard.authorize('super'),async(req,res)=>{
    const {limit,cursor}=z.object({limit:z.coerce.number().int().min(1).max(50).default(20),cursor:id.optional()}).parse(req.query);
    let query=db.collection('administradores').orderBy(FieldPath.documentId()).limit(limit+1);
    if(cursor) query=query.startAfter(cursor);
    const page=(await query.get()).docs;
    const visible=page.slice(0,limit);
    const items=await Promise.all(visible.map(async doc=>{
      const {nome,ativo,role,permissoes,inicial,exclusaoPendente}=doc.data();
      const address=await identity?.accounts?.email(doc.id);
      return {id:doc.id,uid:doc.id,nome,email:address,ativo,role,permissoes,inicial,exclusaoPendente:exclusaoPendente===true};
    }));
    ok(res,{items,nextCursor:page.length>limit?visible.at(-1)!.id:null});
  });
  r.post('/administradores',guard.authorize('super'),async(req,res)=>{
    const actor=res.locals.admin as Admin;
    ok(res,{uid:await createAdmin(db,newAdmin.parse(req.body),actor.uid,identity??firebaseIdentity)},201);
  });
  r.patch('/administradores/:uid',guard.authorize('super'),async(req,res)=>{
    const uid=id.parse(req.params.uid);
    const actor=res.locals.admin as Admin;
    if(uid===actor.uid) throw new ApiError(403,'PROPRIA_CONTA','Não é possível alterar a própria permissão.');
    const {nome,email,...grant}=editAdmin.parse(req.body);
    const result=await setGrant(db,uid,grant,actor.uid,false,identity,nome!==undefined||email!==undefined?{nome,email}:undefined);
    ok(res,{uid,redefinirSenha:result.emailChanged});
  });
  r.delete('/administradores/:uid',guard.authorize('super'),async(req,res)=>{
    const uid=id.parse(req.params.uid);
    const actor=res.locals.admin as Admin;
    if(uid===actor.uid) throw new ApiError(403,'PROPRIA_CONTA','Não é possível excluir a própria conta.');
    await deleteAdmin(db,uid,actor.uid,identity??firebaseIdentity);
    ok(res,{uid});
  });
  return r;
}
