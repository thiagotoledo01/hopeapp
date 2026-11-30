export const supabaseMode = process.env.EXPO_PUBLIC_BACKEND_PROVIDER !== 'firebase';

function configure(){
  const url=new URL(process.env.EXPO_PUBLIC_SUPABASE_URL??'');
  const key=process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const local=['127.0.0.1','localhost','10.0.2.2','[::1]'].includes(url.hostname);
  if(url.pathname!=='/'||url.username||url.password||url.search||url.hash||
    !(url.protocol==='https:'||(__DEV__&&local&&url.protocol==='http:'))||!key?.startsWith('sb_publishable_')){
    throw new Error('Confira a URL do Supabase e a chave pública Publishable.');
  }
  return {base:`${url.origin}/auth/v1`,key};
}

async function request<T>(path:string,body?:object,bearer?:string):Promise<T>{
  const {base,key}=configure();
  const response=await fetch(base+path,{method:'POST',headers:{
    apikey:key,...(bearer?{Authorization:`Bearer ${bearer}`} :{}),
    ...(body?{'Content-Type':'application/json'} :{}),
  },body:body?JSON.stringify(body):undefined});
  if(!response.ok){
    const error=await response.json().catch(()=>null);
    if(path.startsWith('/recover')&&error?.code==='user_not_found') return undefined as T;
    throw new Error(response.status===429?'Muitas tentativas. Aguarde e tente novamente.':'Não foi possível validar a solicitação. Confira os dados.');
  }
  return response.status===204?undefined as T:await response.json();
}
type Session = {access_token:string;refresh_token:string;expires_in:number};
export const supabasePassword=(email:string,password:string)=>request<Session>('/token?grant_type=password',{email,password});
export const supabaseRefresh=(refresh_token:string)=>request<Session>('/token?grant_type=refresh_token',{refresh_token});
export const supabaseLogout=(bearer:string)=>request<void>('/logout?scope=local',undefined,bearer);
export async function supabaseRecover(email:string){
  const link=new URL(process.env.EXPO_PUBLIC_AUTH_RESET_URL??'');
  if(link.pathname!=='/recuperar'||link.search||link.hash||link.username||link.password||
    !(link.protocol==='https:'||__DEV__&&link.protocol==='http:'&&['127.0.0.1','localhost'].includes(link.hostname))) throw Error('Configure o endereço de recuperação do painel Hope.');
  await request(`/recover?redirect_to=${encodeURIComponent(link.href)}`,{email});
}
