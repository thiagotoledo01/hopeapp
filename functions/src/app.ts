import express from 'express';
import helmet from 'helmet';
import {dirname} from 'node:path';
import type {Firestore} from 'firebase-admin/firestore';
import {adminRouter} from './admin';
import {contentRouter} from './content';
import {ApiError,errors,guards,ok,type Runtime} from './http';
import {openapi} from './openapi';
import {presenceRouter} from './presence';
import {webPushRouter} from './web-push';

export function buildApp(db:Firestore,runtime?:Runtime){
  const app=express();
  app.disable('x-powered-by');
  const proxyHops=Number(process.env.TRUST_PROXY_HOPS??0);
  if(Number.isInteger(proxyHops)&&proxyHops>0&&proxyHops<=3) app.set('trust proxy',proxyHops);
  app.use(helmet({crossOriginEmbedderPolicy:false}));
  app.use((req,res,next)=>{
    res.set({'Cache-Control':'no-store','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Cross-Origin-Resource-Policy':'same-origin'});
    const origin=req.get('Origin');
    const config=(process.env.ADMIN_WEB_URL??'').split(',').map(v=>v.trim()).filter(Boolean);
    if(origin){
      let same=false;
      try{
        const parsed=new URL(origin);
        same=parsed.origin===origin&&parsed.host===req.get('Host')&&parsed.protocol==='https:';
      }catch{/* deny malformed origin */}
      if(!config.includes(origin)&&!same) return next(new ApiError(403,'ORIGEM','Origem não autorizada.'));
      res.vary('Origin');
      res.set({'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, PUT, PATCH, DELETE, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type, X-Firebase-AppCheck','Access-Control-Max-Age':'600'});
    }
    if(req.method==='OPTIONS'){res.sendStatus(204);return;}
    next();
  });
  const json=express.json({limit:'128kb',strict:true});
  app.use((req,res,next)=>{
    if(req.path==='/api/v1/webhooks/whatsapp'){next();return;}
    const bytes=(req as typeof req & {rawBody?:Buffer}).rawBody;
    if(bytes&&bytes.length>128*1024) return next(new ApiError(413,'TAMANHO','Solicitação grande demais.'));
    if(['POST','PUT','PATCH'].includes(req.method)&&!req.is('application/json')) return next(new ApiError(415,'FORMATO','Use JSON nesta solicitação.'));
    return json(req,res,next);
  });
  const api=express.Router();
  const guard=guards(db,runtime);
  api.get('/health',(_req,res)=>ok(res,{status:'ok',servico:'Hope API',versao:'1.0.0'}));
  api.get('/openapi.json',(_req,res)=>res.json(runtime?.provider==='supabase'?supabaseOpenApi():openapi));
  api.get('/docs',(_req,res)=>res.type('html').send(`<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><title>Hope API</title><link rel="stylesheet" href="./swagger/swagger-ui.css"><div id="swagger-ui"></div><script src="./swagger/swagger-ui-bundle.js"></script><script src="./swagger-init.js"></script></html>`));
  api.get('/swagger-init.js',(_req,res)=>res.type('js').send(`SwaggerUIBundle({url:'./openapi.json',dom_id:'#swagger-ui',validatorUrl:null,persistAuthorization:false})`));
  const swaggerDir=dirname(require.resolve('swagger-ui-dist/package.json'));
  api.use('/swagger',express.static(swaggerDir,{index:false}));
  api.use(adminRouter(db,guard,runtime?.identity));
  api.use(presenceRouter(db,guard));
  if(runtime?.provider==='supabase') api.use(webPushRouter(db,guard));
  api.use(contentRouter(db,guard,runtime));
  app.use('/api/v1',api);
  app.use((_req,_res,next)=>next(new ApiError(404,'NAO_ENCONTRADO','Rota não encontrada.')));
  app.use(errors);
  return app;
}

function supabaseOpenApi(){
  const paths=JSON.parse(JSON.stringify(openapi.paths).replaceAll('"appCheck":[],"firebase":[]','"supabase":[]').replaceAll('[{"appCheck":[]}]','[]'));
  return {...openapi,paths,components:{securitySchemes:{supabase:{type:'http',scheme:'bearer',bearerFormat:'JWT'},metaSignature:openapi.components.securitySchemes.metaSignature}}};
}
