import {z} from 'zod';
import {buildApp} from '../app';
import {openSupabase} from './runtime';

async function main(){
  const port=z.coerce.number().int().min(1).max(65535).parse(process.env.PORT??8080);
  z.string().min(32).parse(process.env.RATE_LIMIT_SECRET);
  if(process.env.WHATSAPP_MODE==='oficial'){
    z.string().min(16).parse(process.env.META_APP_SECRET);
    z.string().min(16).parse(process.env.META_WEBHOOK_VERIFY_TOKEN);
  }
  const runtime=openSupabase();
  try{
    await runtime.validateDatabase();
  }catch(error){
    await runtime.pool.end();
    throw error;
  }
  const server=buildApp(runtime.store.asStore(),{provider:'supabase',identity:runtime.identity})
    .listen(port,process.env.HOST??'127.0.0.1',()=>console.info(`Hope API (Supabase) na porta ${port}.`));
  for(const signal of ['SIGTERM','SIGINT'] as const) process.once(signal,()=>server.close(()=>void runtime.pool.end()));
}
main().catch(()=>{
  // Não imprimir a URI, chaves ou mensagens de credenciais / SQL.
  console.error('Falha ao iniciar a Hope API. Confira as variáveis, a conexão TLS, o papel hope_backend e a migração.');
  process.exitCode=1;
});
