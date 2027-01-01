import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {type QueryResult} from 'pg';
import {buildApp} from '../../functions/src/app';
import {PostgresStore} from '../../functions/src/supabase/store';
import {Timestamp} from 'firebase-admin/firestore';
import {ApiError,errors} from '../../functions/src/http';
import express from 'express';
import {allowedPushEndpoint,webPushRouter} from '../../functions/src/web-push';

test('Migração PostgreSQL e Hope API no modo Supabase',async t=>{
  const engine=new PGlite();
  t.after(()=>engine.close());
  // Estrutura mínima de Auth para testar o SQL; não simula a autenticação gerenciada.
  await engine.exec(`create role anon; create role authenticated;
    create schema auth; create table auth.sessions (id uuid primary key, user_id uuid not null, created_at timestamptz not null);`);
  await engine.exec(await readFile('supabase/migrations/202611280001_hope.sql','utf8'));
  await engine.exec(await readFile('supabase/migrations/202612010001_web_push.sql','utf8'));
  await engine.exec('set role anon');
  await assert.rejects(engine.query('select body from hope_private.documents'),{code:'42501'});
  await engine.exec('set role authenticated');
  await assert.rejects(engine.query('delete from hope_private.documents'),{code:'42501'});
  await assert.rejects(engine.query(`select hope_private.admin_session_started(null,null)`),{code:'42501'});
  await engine.exec('reset role');
  const uid='902b8977-da70-4a7a-8aa6-6584d4c9fa49';
  const session='e1e4f17b-c099-44e0-8e79-5fb7a05a23ea';
  await engine.query('insert into auth.sessions values ($1,$2,now())',[session,uid]);
  await engine.exec('set role hope_backend');
  const result=await engine.query('select hope_private.admin_session_started($1,$2) as started',[uid,session]);
  assert.ok(result.rows[0]?.started);
  await assert.rejects(engine.query('select * from auth.sessions'),{code:'42501'});
  const query=async(text:string,values?:unknown[])=>{
    const result=await engine.query(text,values);
    return {rows:result.rows,rowCount:result.affectedRows??result.rows.length} as QueryResult;
  };
  const db=new PostgresStore({query,connect:async()=>({query,release(){}})});
  const event=db.collection('eventos').doc('HOPE-2099-0001');
  await assert.rejects(db.runTransaction(async tx=>{
    tx.create(event,{titulo:'Evento não gravado'});
    tx.update(db.collection('eventos').doc('inexistente'),{titulo:'Não existe'});
  }));
  assert.equal((await event.get()).exists,false);
  const now=Date.now();
  const cutoff=process.env.RATE_LIMIT_SECRET;
  process.env.RATE_LIMIT_SECRET='fixture-local-only-for-this-pglite-test';
  t.after(()=>{
    if(cutoff===undefined) delete process.env.RATE_LIMIT_SECRET;
    else process.env.RATE_LIMIT_SECRET=cutoff;
  });
  await db.collection('administradores').doc(uid).set({nome:'Editor teste',ativo:true,role:'superadministrador',permissoes:[],sessaoValidaDesde:now-1000});
  const ordinary='ea550ec7-2fb1-4431-b88b-2e9b09b73adf';
  await db.collection('administradores').doc(ordinary).set({nome:'Administrador comum',ativo:true,role:'administrador',permissoes:['presencas']});
  const addresses=new Map([[uid,'super@example.invalid'],[ordinary,'comum@example.invalid']]);
  const server=buildApp(db.asStore(),{provider:'supabase',identity:{
    verify:async token=>token==='local-fixture' ? {uid,hopeRole:'superadministrador',sessionStartedAt:now} : token==='normal-fixture' ? {uid:ordinary,hopeRole:'administrador',hopePermissions:['presencas'],sessionStartedAt:now}:null,
    requireUser:async()=>{},disable:async()=>{},claims:async()=>{},
    accounts:{
      email:async id=>addresses.get(id)??null,
      create:async address=>{
        if([...addresses.values()].includes(address)) throw new ApiError(409,'EMAIL_EM_USO','Endereço duplicado.');
        const id=randomUUID();addresses.set(id,address);return id;
      },
      updateEmail:async (id,address)=>{
        if([...addresses.values()].includes(address)) throw new ApiError(409,'EMAIL_EM_USO','Endereço duplicado.');
        addresses.set(id,address);
      },
      remove:async id=>{addresses.delete(id);},
    },
  }}).listen(0,'127.0.0.1');
  t.after(()=>{server.close();});
  await once(server,'listening');
  const local=server.address();
  assert.ok(local&&typeof local!=='string');
  async function call(path:string,method='GET',body?:object,token?:string){
    const r=await fetch(`http://127.0.0.1:${local.port}/api/v1${path}`,{method,headers:{
      ...(token?{Authorization:`Bearer ${token}`} :{}),...(body?{'Content-Type':'application/json'} :{}),
    },body:body?JSON.stringify(body):undefined});
    return {status:r.status,body:await r.json() as any};
  }
  assert.equal((await call('/auth')).status,401);
  assert.equal((await call('/auth','GET',undefined,'outro')).status,403);
  assert.equal((await call('/auth','GET',undefined,'local-fixture')).status,200);
  for (const recurso of ['evangelho','liturgia']) {
    const empty=await call(`/${recurso}?data=2099-12-01`);
    assert.equal(empty.status,200);
    assert.equal(empty.body.data,null);
  }
  await t.test('Liturgia escrita pela equipe tem prioridade sobre as leituras automáticas',async()=>{
    const liturgy={titulo:'Liturgia de teste',data:'2099-12-02',tempo:'Tempo comum',cor:'Verde',
      primeiraLeitura:{referencia:'Is 1,1-2',texto:'Texto completo da primeira leitura.'},
      salmo:{referencia:'Sl 1',texto:'Texto completo do salmo responsorial.'},
      evangelho:{referencia:'Mt 1,1-2',texto:'Texto completo do Evangelho.'},
      reflexao:'Reflexão preparada pela equipe.',fonte:'https://example.invalid/liturgia',status:'publicado'};
    const created=await call('/admin/liturgia','POST',liturgy,'local-fixture');
    assert.equal(created.status,201,JSON.stringify(created.body));
    const daily=await call('/leituras-diarias?data=2099-12-02');
    assert.equal(daily.status,200);
    assert.equal(daily.body.data.origem,'equipe');
    assert.deepEqual(daily.body.data.leituras.map((item:{rotulo:string})=>item.rotulo),['Primeira leitura','Salmo responsorial','Evangelho']);
    assert.equal(daily.body.data.leituras[2].texto,'Texto completo do Evangelho.');
    assert.equal(daily.body.data.reflexao,'Reflexão preparada pela equipe.');
    const publicLiturgy=await call('/liturgia?data=2099-12-02');
    assert.equal(publicLiturgy.body.data.titulo,'Liturgia de teste');
  });
  await t.test('Agenda filtra avisos publicados pela data local e pagina sem expor rascunhos',async()=>{
    const date=new Intl.DateTimeFormat('sv-SE',{timeZone:process.env.HOPE_TIME_ZONE||'America/Sao_Paulo'});
    const fixture={descricao:'Aviso de teste da Agenda',categoria:'Oração',status:'publicado'};
    const published=db.collection('publicacoes').doc('avisos').collection('itens');
    await published.doc('fixture-visivel').set({...fixture,titulo:'Aviso às 23h',publicadoEm:'2026-01-08T02:00:00Z',imagem:'https://example.invalid/legado.png'});
    await published.doc('fixture-outro').set({...fixture,titulo:'Outro aviso',publicadoEm:'2026-01-08T01:30:00Z'});
    await published.doc('fixture-rascunho').set({...fixture,titulo:'Rascunho',status:'rascunho',publicadoEm:'2026-01-08T02:00:00Z'});
    const day=date.format(new Date('2026-01-08T02:00:00Z'));
    const url=`/avisos?de=${day}&ate=${day}&limit=1`;
    const first=await call(url);
    assert.equal(first.status,200,JSON.stringify(first.body));
    assert.equal(first.body.data.items[0].id,'fixture-visivel');
    assert.equal(first.body.data.items[0].diaCalendario,day);
    assert.equal(first.body.data.items[0].imagem,undefined);
    assert.equal((await call('/avisos/fixture-visivel')).body.data.imagem,undefined);
    const next=await call(`${url}&cursor=${encodeURIComponent(first.body.data.nextCursor)}`);
    assert.deepEqual(next.body.data.items.map((item:{id:string})=>item.id),['fixture-outro']);
    const outside=await call('/avisos?de=2025-10-01&ate=2025-10-31');
    assert.deepEqual(outside.body.data.items,[]);
  });
  await t.test('seleção de eventos, resumo por dia, galeria por link e novenas da API',async()=>{
    const admin='local-fixture';
    const eventData={titulo:'Encontro selecionável',descricao:'Um encontro público',categoria:'Encontros Hope',data:'2098-08-07',horario:'19:30',local:'Salão',administradorId:uid};
    const active=await call('/admin/eventos','POST',{...eventData,status:'publicado'},admin);
    const draft=await call('/admin/eventos','POST',{...eventData,status:'rascunho'},admin);
    assert.equal(active.status,201);assert.equal(draft.status,201);
    assert.equal((await call('/admin/eventos-vinculaveis','GET',undefined,'normal-fixture')).status,403);
    const chooser=await call('/admin/eventos-vinculaveis','GET',undefined,admin);
    assert.equal(chooser.status,200);
    assert.equal(chooser.body.data.items[0].codigo,active.body.data.id);
    assert.ok(!chooser.body.data.items.some((item:{id:string})=>item.id===draft.body.data.id));
    const pocket={titulo:'Encontro',descricao:'Um resumo público',tema:'Serviço',topicos:['Acolhimento'],reflexao:'Sirva a comunidade.',status:'publicado'};
    assert.equal((await call('/admin/pocket','POST',{...pocket,data:'2026-01-08'},admin)).status,201);
    assert.equal((await call('/admin/pocket','POST',{...pocket,data:'2026-01-15'},admin)).status,201);
    const one=await call('/pocket?de=2026-01-08&ate=2026-01-08');
    assert.deepEqual(one.body.data.items.map((item:{data:string})=>item.data),['2026-01-08']);
    const history=await call('/pocket');
    assert.deepEqual(history.body.data.items.map((item:{data:string})=>item.data),['2026-01-15','2026-01-08']);
    const url='https://drive.google.com/drive/folders/fixture';
    const gallery=await call('/admin/galeria','POST',{url},admin);
    assert.equal(gallery.status,201);
    assert.equal((await call(`/galeria/${gallery.body.data.id}`)).body.data.url,url);
    assert.equal((await call('/admin/galeria','POST',{url,imagem:url},admin)).status,400);
    const novenas=await call('/novenas-automaticas');
    assert.equal(novenas.status,200);
    assert.equal(novenas.body.data.items.length,2);
    const novena=await call(`/novenas/${novenas.body.data.items[0].id}`);
    assert.equal(novena.body.data.dias.length,9);
  });
  await t.test('perguntas e respostas anônimas só são públicas após moderação; sugestões são privadas',async()=>{
    const admin='local-fixture';
    const texto='Como posso rezar com a comunidade?';
    assert.equal((await call('/perguntas','POST',{texto})).status,202);
    const privateList=await call('/admin/perguntas','GET',undefined,admin);
    const id=privateList.body.data.items.find((item:{texto:string})=>item.texto===texto).id;
    const route=`/perguntas/${id}`, reply={texto:'Comece reservando um momento de oração com o grupo.'};
    assert.equal((await call(route)).status,404);
    assert.equal((await call(`${route}/respostas`,'POST',reply)).status,404);
    assert.equal((await call(`/admin${route}`,'PUT',{status:'publicado'},admin)).status,200);
    assert.equal((await call(`${route}/respostas`,'POST',reply)).status,202);
    assert.deepEqual((await call(route)).body.data.respostasComunidade,[]);
    const question=(await call('/admin/perguntas','GET',undefined,admin)).body.data.items.find((item:{id:string})=>item.id===id);
    const answerId=question.respostasComunidade[0].id;
    const moderation=`/admin${route}/respostas/${answerId}`;
    assert.equal((await call(moderation,'PUT',{status:'publicado'},'normal-fixture')).status,403);
    assert.equal((await call(moderation,'PUT',{status:'publicado'},admin)).status,200);
    const replies=(await call(route)).body.data.respostasComunidade;
    assert.deepEqual(Object.keys(replies[0]).sort(),['criadoEm','id','texto']);
    assert.equal(replies[0].texto,reply.texto);
    const listed=(await call('/perguntas?q=comunidade')).body.data.items[0];
    assert.equal(listed.quantidadeRespostasComunidade,1);
    assert.equal(listed.respostasComunidade,undefined);
    assert.equal((await call(`/admin${route}`,'PUT',{status:'publicado',resposta:'Junte-se ao grupo.'},admin)).status,200);
    assert.equal((await call(route)).body.data.respostasComunidade.length,1);
    assert.equal((await call(moderation,'PUT',{status:'rejeitado'},admin)).status,200);
    assert.deepEqual((await call(route)).body.data.respostasComunidade,[]);
    assert.equal((await call('/sugestoes','POST',{texto:'Minha sugestão é organizar mais encontros.'})).status,202);
    assert.equal((await call('/sugestoes')).status,404);
    assert.equal((await call('/admin/sugestoes','GET',undefined,'normal-fixture')).status,403);
    assert.equal((await call('/admin/sugestoes','GET',undefined,admin)).body.data.items.length,1);
  });
  await t.test('Ciclismo ecológico é aceito e filtrado no Hope Fit público e administrativo',async()=>{
    const admin='local-fixture';
    const base={titulo:'Pedalada do Hope',descricao:'Passeio de bicicleta da comunidade',data:'2097-04-12',horario:'09:00',local:'Salão da comunidade',administradorId:uid};
    const activity='Ciclismo ecológico';
    const cycling=await call('/admin/hope-fit','POST',{...base,atividade:activity,status:'publicado'},admin);
    const draft=await call('/admin/hope-fit','POST',{...base,atividade:activity,status:'rascunho'},admin);
    const walk=await call('/admin/hope-fit','POST',{...base,atividade:'Caminhadas',status:'publicado'},admin);
    assert.equal(cycling.status,201);
    assert.equal(draft.status,201);
    assert.equal(walk.status,201);
    assert.ok((await call('/categorias')).body.data.hopeFit.includes(activity));
    const query=`?atividade=${encodeURIComponent(activity)}`;
    const publicResults=await call(`/hope-fit${query}`);
    assert.deepEqual(publicResults.body.data.items.map((item:{id:string})=>item.id),[cycling.body.data.id]);
    assert.equal(publicResults.body.data.items[0].categoria,'Hope Fit');
    const privateResults=await call(`/admin/hope-fit${query}`,'GET',undefined,admin);
    assert.deepEqual(new Set(privateResults.body.data.items.map((item:{id:string})=>item.id)),new Set([cycling.body.data.id,draft.body.data.id]));
  });
  await t.test('exclusão por titular retira evento da Agenda e do Hopiou, sem apagar auditoria nem reutilizar código',async()=>{
    const admin='local-fixture';
    const input={titulo:'Encontro antigo de teste',descricao:'Evento de teste já encerrado',categoria:'Encontros Hope',data:'2020-03-01',horario:'19:30',local:'Salão',administradorId:uid,status:'publicado',confirmacaoHabilitada:true};
    const first=await call('/admin/eventos','POST',input,admin);
    assert.equal(first.status,201);
    const code=first.body.data.id, path=`/admin/eventos/${code}`;
    await db.collection('eventos').doc(code).update({quantidadeConfirmados:3});
    const otherAdmin=db.collection('administradores').doc(ordinary);
    await otherAdmin.update({permissoes:['eventos']});
    try { assert.equal((await call(path,'DELETE',undefined,'normal-fixture')).status,403); }
    finally { await otherAdmin.update({permissoes:[]}); }
    const linked=await call('/admin/avisos','POST',{titulo:'Aviso que mantém o vínculo',descricao:'Comunicado de teste',categoria:'Evento',eventoCodigo:code},admin);
    assert.equal(linked.status,201);
    assert.equal((await call(path,'DELETE',undefined,admin)).body.error.code,'AVISO_VINCULADO');
    assert.equal((await call(`/admin/avisos/${linked.body.data.id}`,'DELETE',undefined,admin)).status,200);
    assert.equal((await call(path,'DELETE',undefined,admin)).status,200);
    assert.equal((await call(`/eventos/${code}`)).status,404);
    assert.equal((await call(path,'PUT',input,admin)).status,404);
    assert.equal((await call('/presencas/iniciar','POST',{codigo:code})).status,409);
    for(const listing of ['/admin/eventos','/admin/presencas']){
      assert.ok(!(await call(listing,'GET',undefined,admin)).body.data.items.some((row:{id:string})=>row.id===code));
    }
    assert.equal((await db.collection('eventos').doc(code).get()).data()?.quantidadeConfirmados,3);
    assert.ok((await db.collection('auditoria').get()).docs.some(doc=>doc.data()?.acao==='DELETE'&&doc.data()?.id===code));
    const upcoming=await call('/admin/eventos','POST',{...input,data:'2098-12-17'},admin);
    assert.equal(upcoming.status,201);
    assert.notEqual(upcoming.body.data.id,code);
    assert.equal((await call(`/admin/eventos/${upcoming.body.data.id}`,'DELETE',undefined,admin)).body.error.code,'EVENTO_FUTURO');
  });
  await t.test('Web Push: permissão, fila, entrega, lembretes e retirada do consentimento',async subtest=>{
    const env={
      HOPE_VAPID_PUBLIC_KEY:'A'.repeat(87),HOPE_VAPID_PRIVATE_KEY:'A'.repeat(43),
      HOPE_VAPID_SUBJECT:'mailto:hope@example.invalid',HOPE_PUSH_CRON_TOKEN:'b'.repeat(64),
    };
    const previous=Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]]));
    Object.assign(process.env,env);
    subtest.after(()=>{for(const [key,value] of Object.entries(previous)){if(value===undefined) delete process.env[key]; else process.env[key]=value;}});
    const sent:{title:string;path:string}[]=[];
    const worker=express().use(express.json()).use(webPushRouter(db.asStore(),{
      publicGuard:(_req,_res,next)=>next(),authorize:()=> (_req,_res,next)=>next(),
    },async(_sub,payload)=>{sent.push(payload);return 'sent';})).use(errors).listen(0,'127.0.0.1');
    subtest.after(()=>worker.close());
    await once(worker,'listening');
    const workerAddress=worker.address();
    assert.ok(workerAddress&&typeof workerAddress!=='string');
    const execute=(key:string)=>fetch(`http://127.0.0.1:${workerAddress.port}/interno/push/processar`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${key}`},body:'{}'});
    const segredo='c'.repeat(64);
    const inscricao={endpoint:'https://fcm.googleapis.com/fcm/send/fixture',keys:{p256dh:'A'.repeat(87),auth:'A'.repeat(22)}};
    assert.equal(allowedPushEndpoint('https://web.push.apple.com/fixture'),true);
    assert.equal(allowedPushEndpoint('https://127.0.0.1/push'),false);
    assert.equal(allowedPushEndpoint('https://web.push.apple.com@127.0.0.1/push'),false);
    assert.equal(allowedPushEndpoint('https://fcm.googleapis.com.evil.invalid/push'),false);
    assert.equal((await call('/push/ativar','POST',{segredo,inscricao:{...inscricao,endpoint:'https://127.0.0.1/x'}})).status,400);
    assert.equal((await call('/push/ativar','POST',{segredo,inscricao})).status,200);
    assert.equal((await call('/push/config')).body.data.publicKey,env.HOPE_VAPID_PUBLIC_KEY);
    const notice={titulo:'Aviso Web Push',descricao:'Teste da fila sem enviar de verdade',destino:'agenda'};
    assert.equal((await call('/admin/notificacoes','POST',notice,'normal-fixture')).status,403);
    assert.equal((await call('/admin/notificacoes','POST',notice,'local-fixture')).body.data.enfileirado,true);
    assert.equal((await execute('d'.repeat(64))).status,403);
    assert.equal((await execute(env.HOPE_PUSH_CRON_TOKEN)).status,200);
    assert.equal(sent[0]?.path,'/agenda');
    assert.equal((await execute(env.HOPE_PUSH_CRON_TOKEN)).status,200);
    assert.equal(sent.length,1);
    const aviso={titulo:'Recado do grupo',descricao:'Teste automático de publicação',categoria:'Geral',status:'rascunho'};
    const draft=await call('/admin/avisos','POST',aviso,'local-fixture');
    assert.equal(draft.status,201);
    const noticeId=draft.body.data.id;
    const noticeJob=db.collection('push_fila').doc(`publicacao-${noticeId}`);
    assert.equal((await noticeJob.get()).exists,false);
    const path=`/admin/avisos/${noticeId}`;
    const draftWithoutStatus={titulo:aviso.titulo,descricao:aviso.descricao,categoria:aviso.categoria};
    assert.equal((await call(path,'PUT',draftWithoutStatus,'local-fixture')).status,200);
    assert.equal((await call(`/avisos/${noticeId}`)).status,404);
    const published={...aviso,status:'publicado'};
    assert.equal((await call(path,'PUT',published,'local-fixture')).body.data.enfileirado,true);
    assert.equal((await execute(env.HOPE_PUSH_CRON_TOKEN)).status,200);
    assert.equal(sent[1]?.path,`/conteudo/avisos/${noticeId}`);
    assert.equal((await call(path,'PUT',{...published,titulo:'Correção do recado'},'local-fixture')).body.data.enfileirado,undefined);
    assert.equal((await execute(env.HOPE_PUSH_CRON_TOKEN)).status,200);
    assert.equal(sent.length,2);
    const immediate={titulo:'Aviso publicado agora',descricao:'Um novo recado',categoria:'Geral'};
    const future=new Date(Date.now()+60*60_000).toISOString();
    assert.equal((await call('/admin/avisos','POST',{...immediate,publicadoEm:future},'local-fixture')).status,400);
    assert.equal((await call('/admin/avisos','POST',{...immediate,imagem:'https://example.invalid/imagem.png'},'local-fixture')).status,400);
    assert.equal((await call('/admin/avisos','POST',{...immediate,expiraEm:'2020-01-01T12:00:00Z'},'local-fixture')).status,400);
    const newest=await call('/admin/avisos','POST',{...immediate,expiraEm:'2098-10-15'},'local-fixture');
    assert.equal(newest.body.data.enfileirado,true);
    const publishedNow=(await call(`/avisos/${newest.body.data.id}`)).body.data;
    assert.equal(publishedNow.status,'publicado');
    assert.equal(new Intl.DateTimeFormat('sv-SE',{timeZone:process.env.HOPE_TIME_ZONE||'America/Sao_Paulo'}).format(Date.parse(publishedNow.expiraEm)-1),'2098-10-15');
    assert.ok(Math.abs(Date.now()-Date.parse(publishedNow.publicadoEm))<60_000);
    assert.equal((await execute(env.HOPE_PUSH_CRON_TOKEN)).status,200);
    assert.equal(sent.length,3);
    const reminder={segredo,titulo:'Lembrete',mensagem:'Tem um encontro',data:new Date(Date.now()+60_000).toISOString()};
    const first=await call('/push/lembretes','POST',reminder);
    assert.equal(first.status,201);
    const job=db.collection('push_fila').doc(first.body.data.id);
    assert.equal((await call('/push/cancelar-lembrete','POST',{segredo:'e'.repeat(64),id:job.id})).status,200);
    assert.equal((await job.get()).exists,true);
    await job.update({data:new Date(Date.now()-1000).toISOString()});
    assert.equal((await execute(env.HOPE_PUSH_CRON_TOKEN)).status,200);
    assert.equal(sent[3]?.title,'Lembrete');
    const second=await call('/push/lembretes','POST',reminder);
    assert.equal(second.status,201);
    assert.equal((await call('/push/desativar','POST',{segredo})).status,200);
    assert.equal((await db.collection('push_fila').doc(second.body.data.id).get()).exists,false);
    assert.equal((await call('/push/lembretes','POST',reminder)).status,409);
  });
  await t.test('CRUD desktop dos administradores e proteção do titular',async()=>{
    const token='local-fixture';
    const payload={nome:'Novo editor',email:'edicao@example.invalid',role:'administrador',ativo:true,permissoes:['avisos']};
    assert.equal((await call('/administradores','POST',payload)).status,401);
    assert.equal((await call('/administradores','POST',payload,'normal-fixture')).status,403);
    assert.equal((await call('/administradores','GET',undefined,'normal-fixture')).status,403);
    const created=await call('/administradores','POST',payload,token);
    assert.equal(created.status,201,JSON.stringify(created.body));
    const newUid=created.body.data.uid;
    assert.equal((await call('/administradores','POST',payload,token)).status,409);
    assert.equal((await call(`/administradores/${newUid}`,'PATCH',{...payload,email:'super@example.invalid'},token)).status,409);
    assert.equal((await db.collection('administradores').doc(newUid).get()).get('ativo'),true);
    const updated=await call(`/administradores/${newUid}`,'PATCH',{...payload,ativo:false,nome:'Editor atualizado',email:'novo@example.invalid'},token);
    assert.equal(updated.status,200);
    assert.equal(updated.body.data.redefinirSenha,true);
    const list=await call('/administradores','GET',undefined,token);
    const row=list.body.data.items.find((item:Record<string,unknown>)=>item.uid===newUid);
    assert.equal(row.email,'novo@example.invalid');
    assert.equal(row.nome,'Editor atualizado');
    assert.equal(row.ativo,false);
    assert.equal((await call(`/administradores/${uid}`,'DELETE',undefined,token)).status,403);
    const assigned=db.collection('eventos').doc('vinculo-de-teste');
    await assigned.set({administradorId:newUid,status:'publicado',inicioEm:'2099-06-10T21:00:00Z'});
    assert.equal((await call(`/administradores/${newUid}`,'DELETE',undefined,token)).body.error.code,'ADMIN_EVENTOS');
    await assigned.delete();
    assert.equal((await call(`/administradores/${newUid}`,'DELETE',undefined,token)).status,200);
    assert.equal(addresses.has(newUid),false);
    assert.equal((await db.collection('administradores').doc(newUid).get()).exists,false);
  });
  const eventInput={titulo:'Encontro SQL',descricao:'Evento de teste',categoria:'Encontros Hope',status:'publicado',data:'2099-12-01',horario:'14:00',local:'Local de teste',administradorId:uid,confirmacaoHabilitada:true};
  assert.equal((await call('/admin/eventos','POST',{...eventInput,codigo:'HOPE-9999-1234'},'local-fixture')).status,400);
  const created=await call('/admin/eventos','POST',eventInput,'local-fixture');
  assert.equal(created.status,201,JSON.stringify(created.body));
  const code=created.body.data.id;
  assert.match(code,/^HOPE-\d{4}-\d{4,}$/);
  const edited=await call(`/admin/eventos/${code}`,'PUT',{...eventInput,titulo:'Encontro SQL atualizado'},'local-fixture');
  assert.equal(edited.body.data.id,code);
  const listed=await call('/eventos?de=2099-01-01&ate=2099-12-31');
  assert.equal(listed.body.data.items[0].codigo,code);
  assert.equal(listed.body.data.items[0].administradorId,undefined);
  assert.equal(listed.body.data.items[0].quantidadeConfirmados,undefined);
  await db.collection('administradores').doc(ordinary).update({permissoes:['presencas']});
  await db.collection('integracoes_whatsapp').doc(uid).set({modo:'manual',numero:'15550102030',ativo:true});
  await db.collection('configuracoes').doc('whatsapp_atendentes').set({
    atendentes:[
      {nome:'Beatriz',numero:'15550100003'},
      {nome:'Thiago',numero:'15550102030'},
      {nome:'Alice',numero:'15550100002'},
      {nome:'Marina',numero:'15550100001'},
    ],
    proximo:0,
  });
  const start=await call('/presencas/iniciar','POST',{codigo:code});
  assert.equal(start.status,201);
  const {referencia}=start.body.data;
  assert.deepEqual(Object.keys(start.body.data).sort(),['expiraEm','referencia','url']);
  assert.match(start.body.data.url,/wa\.me\/15550100001/);
  const second=await call('/presencas/iniciar','POST',{codigo:code});
  assert.match(second.body.data.url,/wa\.me\/15550100002/);
  const third=await call('/presencas/iniciar','POST',{codigo:code});
  assert.match(third.body.data.url,/wa\.me\/15550100003/);
  const fourth=await call('/presencas/iniciar','POST',{codigo:code});
  assert.match(fourth.body.data.url,/wa\.me\/15550100001/);
  assert.equal((await db.collection('configuracoes').doc('whatsapp_atendentes').get()).get('proximo'),1);
  const parallel=await Promise.all(Array.from({length:6},()=>call('/presencas/iniciar','POST',{codigo:code})));
  assert.deepEqual(parallel.map(r=>new URL(r.body.data.url).pathname).sort(),
    ['/15550100001','/15550100001','/15550100002','/15550100002','/15550100003','/15550100003']);
  assert.equal((await db.collection('configuracoes').doc('whatsapp_atendentes').get()).get('proximo'),1);
  const listedPresences=await call('/admin/presencas','GET',undefined,'normal-fixture');
  assert.equal(listedPresences.status,200);
  assert.ok(listedPresences.body.data.items.some((row:{id:string})=>row.id===code));
  const review=await call('/presencas/revisar','POST',{codigo:code,referencia},'normal-fixture');
  assert.equal(review.status,200);
  assert.equal(review.body.data.codigo,code);
  assert.equal(review.body.data.expiraEm,start.body.data.expiraEm);
  assert.equal((await call('/presencas/status','POST',{referencia})).body.data.status,'pendente');
  assert.equal((await call('/presencas/manual','POST',{codigo:code,referencia},'normal-fixture')).status,200);
  const repeated=await call('/presencas/manual','POST',{codigo:code,referencia},'normal-fixture');
  assert.equal(repeated.status,200);
  assert.equal(repeated.body.data.quantidadeConfirmados,1);
  const actual=await call(`/eventos/${code}`);
  assert.equal(actual.body.data.codigo,code);
  assert.equal(actual.body.data.quantidadeConfirmados,undefined);
  const mirror=db.collection('publicacoes').doc('eventos').collection('itens').doc(code);
  assert.equal((await mirror.get()).data()?.quantidadeConfirmados,undefined);
  await mirror.update({quantidadeConfirmados:1,limiteParticipantes:10});
  const legacy=(await call(`/eventos/${code}`)).body.data;
  assert.equal(legacy.codigo,code);
  assert.equal(legacy.quantidadeConfirmados,undefined);
  assert.equal(legacy.limiteParticipantes,undefined);
  assert.equal((await call('/eventos?de=2099-01-01&ate=2099-12-31')).body.data.items[0].quantidadeConfirmados,undefined);
  const adminList=await call('/admin/presencas','GET',undefined,'normal-fixture');
  assert.equal(adminList.body.data.items.find((row:{id:string})=>row.id===code).quantidadeConfirmados,1);
  assert.equal((await call('/presencas/status','POST',{referencia})).body.data.status,'confirmado');
  assert.equal((await call('/presencas/status','POST',{referencia})).status,404);
  const {status}=await call('/sugestoes','POST',{texto:'Uma atividade de acolhimento.'});
  assert.equal(status,202);
  await db.collection('sugestoes').doc('expirada').set({texto:'texto de teste',expiraEm:Timestamp.fromMillis(now-500)});
  const privateList=await call('/admin/sugestoes','GET',undefined,'local-fixture');
  assert.deepEqual(privateList.body.data.items.map((item:{texto:string})=>item.texto).sort(),[
    'Minha sugestão é organizar mais encontros.', 'Uma atividade de acolhimento.',
  ]);
  await db.collection('administradores').doc(uid).update({sessaoValidaDesde:now+1000});
  assert.equal((await call('/auth','GET',undefined,'local-fixture')).body.error.code,'SESSAO_REVOGADA');
});
