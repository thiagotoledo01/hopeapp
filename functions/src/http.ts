import {createHmac} from 'node:crypto';
import {getAppCheck} from 'firebase-admin/app-check';
import {getAuth} from 'firebase-admin/auth';
import {Timestamp,type Firestore} from 'firebase-admin/firestore';
import express,{type ErrorRequestHandler,type RequestHandler} from 'express';
import {z,ZodError} from 'zod';
import {permissions,type Permission} from '../../packages/shared/src';

export class ApiError extends Error {
  constructor(public status:number,public code:string,message:string) {super(message);}
}
export const adminGrant = z.strictObject({ativo:z.boolean(),role:z.enum(['administrador','superadministrador']),permissoes:z.array(z.enum(permissions)).max(permissions.length)});
export type Admin = z.infer<typeof adminGrant> & {uid:string;nome:string;inicial?:boolean};
export type Identity = {uid:string;hopeRole?:unknown;hopePermissions?:unknown;sessionStartedAt?:number};
export interface RuntimeAuth {
  verify(token:string):Promise<Identity|null>;
  requireUser(uid:string):Promise<unknown>;
  disable(uid:string,disabled:boolean):Promise<unknown>;
  claims(uid:string,claims:{hopeRole:string;hopePermissions:string[]}|null):Promise<unknown>;
  revoke?(uid:string):Promise<unknown>;
  accounts?:{
    email(uid:string):Promise<string|null>;
    create(email:string, password:string):Promise<string>;
    updateEmail(uid:string, email:string, password:string):Promise<void>;
    remove(uid:string):Promise<void>;
  };
}
export const firebaseIdentity:RuntimeAuth={
  verify:token=>getAuth().verifyIdToken(token,true),
  requireUser:uid=>getAuth().getUser(uid),
  disable:(uid,disabled)=>getAuth().updateUser(uid,{disabled}),
  claims:(uid,claims)=>getAuth().setCustomUserClaims(uid,claims),
  revoke:uid=>getAuth().revokeRefreshTokens(uid),
};
export type Runtime = { provider:'supabase'; identity:RuntimeAuth };
export const emulator = ()=>process.env.FUNCTIONS_EMULATOR==='true' && process.env.GCLOUD_PROJECT?.startsWith('demo-')===true;
export const ok = (res:express.Response,data:unknown,status=200)=>res.status(status).json({data});

export const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  if (res.headersSent) {res.end();return;}
  if (err instanceof ApiError) {res.status(err.status).json({error:{code:err.code,message:err.message}});return;}
  if (err instanceof ZodError) {
    res.status(400).json({error:{code:'INVALIDO',message:'Confira os campos preenchidos.',campos:err.issues.map(i=>i.path.join('.'))}});
    return;
  }
  if (err?.type==='entity.too.large'||err?.type==='entity.parse.failed') {
    res.status(err.status).json({error:{code:'CORPO_INVALIDO',message:'A solicitação está em formato inválido ou excede o limite.'}});return;
  }
  // Nunca serialize o erro, requisição ou caminho: podem conter conteúdo voluntário ou campos da Meta.
  console.error('hope_api_operacao_falhou');
  res.status(500).json({error:{code:'INTERNO',message:'Não foi possível concluir a operação.'}});
};

export function guards(db:Firestore,runtime?:Runtime) {
  const appCheck:RequestHandler = async (req,_res,next)=>{
    if(runtime?.provider==='supabase') {next();return;}
    if(emulator() && process.env.APP_CHECK_EMULATOR_BYPASS==='true') {next();return;}
    const token=req.get('X-Firebase-AppCheck');
    const allowed=(process.env.APP_CHECK_APP_IDS??'').split(',').map(v=>v.trim()).filter(Boolean);
    if(!token || !allowed.length) throw new ApiError(401,'APP_CHECK','Não foi possível verificar o aplicativo.');
    let appId:string;
    try { appId=(await getAppCheck().verifyToken(token)).appId; }
    catch {throw new ApiError(401,'APP_CHECK','Não foi possível verificar o aplicativo.');}
    if(!allowed.includes(appId)) throw new ApiError(403,'APP_CHECK','Aplicativo não autorizado.');
    next();
  };
  const limit:RequestHandler = async (req,_res,next)=>{
    if(req.method==='GET' || req.method==='HEAD') {next();return;}
    const secret=process.env.RATE_LIMIT_SECRET || (emulator()?'local-emulator-only':undefined);
    if(!secret) throw new ApiError(503,'LIMITE_INDISPONIVEL','Tente novamente mais tarde.');
    const bucket=Math.floor(Date.now()/300_000);
    const isStatus=req.path==='/presencas/status';
    const operation=isStatus?'status':req.path==='/presencas/iniciar'?'inicio':'envio';
    const hash=createHmac('sha256',secret).update(`${bucket}:${operation}:${req.ip??'desconhecido'}`).digest('hex');
    const ref=db.collection('limites_temporarios').doc(hash);
    await db.runTransaction(async tx=>{
      const count=(await tx.get(ref)).data()?.count??0;
      if(count>=(isStatus?150:25)) throw new ApiError(429,'LIMITE','Muitas tentativas. Aguarde alguns minutos.');
      tx.set(ref,{count:count+1,expiraEm:Timestamp.fromMillis((bucket+2)*300_000)});
    });
    next();
  };
  const publicGuard:RequestHandler=(req,res,next)=>Promise.resolve(appCheck(req,res,(err?:unknown)=>{
    if(err){next(err);return;}
    Promise.resolve(limit(req,res,next)).catch(next);
  })).catch(next);
  const authorize=(permission?:string):RequestHandler=>async (req,res,next)=>{
    await Promise.resolve(appCheck(req,res,()=>{}));
    const header=req.get('Authorization');
    if(!header?.startsWith('Bearer ')) throw new ApiError(401,'SESSAO','Entre com uma conta administrativa.');
    const token=await (runtime?.identity??firebaseIdentity).verify(header.slice(7)).catch(()=>null);
    if(!token || typeof token.hopeRole!=='string'||!['administrador','superadministrador'].includes(token.hopeRole)) throw new ApiError(403,'PERMISSAO','Acesso administrativo não autorizado.');
    const record=(await db.collection('administradores').doc(token.uid).get()).data();
    if(!record?.ativo||record.role!==token.hopeRole) throw new ApiError(403,'PERMISSAO','Acesso administrativo não autorizado.');
    if(runtime?.provider==='supabase'&&(!token.sessionStartedAt||token.sessionStartedAt<(record.sessaoValidaDesde??0))) throw new ApiError(403,'SESSAO_REVOGADA','Entre novamente para continuar.');
    const admin={uid:token.uid,nome:String(record.nome),role:record.role,ativo:true,inicial:record.inicial,permissoes:permissions.filter(p=>Array.isArray(record.permissoes)&&record.permissoes.includes(p)&&Array.isArray(token.hopePermissions)&&token.hopePermissions.includes(p))} as Admin;
    if(permission&&admin.role!=='superadministrador'&&(permission==='super'||!admin.permissoes.includes(permission as Permission))) throw new ApiError(403,'PERMISSAO','Você não tem permissão para esta ação.');
    res.locals.admin=admin;
    next();
  };
  return {authorize,publicGuard};
}
