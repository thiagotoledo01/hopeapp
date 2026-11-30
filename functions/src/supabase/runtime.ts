import {createClient} from '@supabase/supabase-js';
import {z} from 'zod';
import {ApiError,type RuntimeAuth} from '../http';
import {connectStore} from './store';

const uuid=z.uuid();
const claimsShape=z.object({sub:uuid,session_id:uuid,app_metadata:z.object({hopeRole:z.string().optional().nullable(),hopePermissions:z.array(z.string()).optional().nullable()}).optional()});
const config=z.object({
  SUPABASE_URL:z.url(),
  SUPABASE_SECRET_KEY:z.string().startsWith('sb_secret_').min(20),
  DATABASE_URL:z.string().min(20),
});

export function openSupabase(){
  const env=config.parse(process.env);
  const base=new URL(env.SUPABASE_URL);
  if(base.pathname!=='/'||base.username||base.password||base.search||base.hash||
    !(base.protocol==='https:'||base.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(base.hostname)&&process.env.NODE_ENV!=='production')) throw Error('SUPABASE_URL inválida.');
  const sdk=createClient(env.SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {store,pool}=connectStore(env.DATABASE_URL);
  function identityWriteError(error:{code?:string}):never{
    if(error.code==='email_exists'||error.code==='user_already_exists') throw new ApiError(409,'EMAIL_EM_USO','Já existe uma conta com esse e-mail.');
    throw new ApiError(502,'AUTH_INDISPONIVEL','Não foi possível alterar a conta no Supabase Auth.');
  }
  const identity:RuntimeAuth={
    async verify(token){
      if(token.length>8192) return null;
      const {data,error}=await sdk.auth.getUser(token);
      if(error||!data.user) return null;
      const decoded=claimsShape.safeParse(JSON.parse(Buffer.from(token.split('.')[1]??'','base64url').toString()));
      if(!decoded.success||decoded.data.sub!==data.user.id) return null;
      const {sub,session_id,app_metadata}=decoded.data;
      const result=await pool.query('select hope_private.admin_session_started($1::uuid,$2::uuid) as started',[sub,session_id]);
      const started=result.rows[0]?.started;
      if(!(started instanceof Date)||!Number.isFinite(started.getTime())) return null;
      return {uid:sub,hopeRole:app_metadata?.hopeRole,hopePermissions:app_metadata?.hopePermissions,sessionStartedAt:started.getTime()};
    },
    async requireUser(uid){
      uuid.parse(uid);
      const {data,error}=await sdk.auth.admin.getUserById(uid);
      if(error?.status===404||(!error&&!data.user)) throw new ApiError(404,'ADMIN_AUTH','Conta não encontrada no Supabase Auth.');
      if(error) identityWriteError(error);
      return data.user;
    },
    async disable(uid,disabled){
      const {error}=await sdk.auth.admin.updateUserById(uuid.parse(uid),{ban_duration:disabled?'876000h':'none'});
      if(error) throw Error('Não foi possível atualizar o acesso Auth.');
    },
    async claims(uid,claims){
      const {error}=await sdk.auth.admin.updateUserById(uuid.parse(uid),{app_metadata:claims??{hopeRole:null,hopePermissions:null}});
      if(error) throw Error('Não foi possível atualizar os metadados Auth.');
    },
    accounts:{
      async email(uid){
        const {data,error}=await sdk.auth.admin.getUserById(uuid.parse(uid));
        if(error?.status===404||error?.code==='user_not_found') return null;
        if(error) identityWriteError(error);
        return data.user?.email??null;
      },
      async create(email,password){
        const {data,error}=await sdk.auth.admin.createUser({email,email_confirm:true,password});
        if(error) identityWriteError(error);
        if(!data.user) throw new ApiError(502,'ADMIN_AUTH','O Supabase Auth não retornou a conta criada.');
        return data.user.id;
      },
      async updateEmail(uid,email,password){
        const {error}=await sdk.auth.admin.updateUserById(uuid.parse(uid),{email,email_confirm:true,password});
        if(error) identityWriteError(error);
      },
      async remove(uid){
        const {error}=await sdk.auth.admin.deleteUser(uuid.parse(uid));
        if(error&&error.status!==404&&error.code!=='user_not_found') identityWriteError(error);
      },
    },
  };
  async function validateDatabase(){
    const result=await pool.query(`select current_user as role,to_regclass('hope_private.documents') as table`);
    if(result.rows[0]?.role!=='hope_backend'||!result.rows[0]?.table) throw Error('Use o papel hope_backend e aplique a migração SQL.');
  }
  return {sdk,store,identity,pool,validateDatabase};
}
