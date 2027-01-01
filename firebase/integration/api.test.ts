import assert from 'node:assert/strict';
import {createHmac,randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {test} from 'node:test';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {buildApp} from '../../functions/src/app';

test('Hope API com Auth e Firestore reais do Emulator Suite',async t=>{
  const host=process.env.FIREBASE_AUTH_EMULATOR_HOST;
  assert.match(host??'',/^(?:127\.0\.0\.1|localhost):\d+$/);
  assert.match(process.env.FIRESTORE_EMULATOR_HOST??'',/^(?:127\.0\.0\.1|localhost):\d+$/);
  Object.assign(process.env,{FUNCTIONS_EMULATOR:'true',GCLOUD_PROJECT:'demo-hope-app',APP_CHECK_EMULATOR_BYPASS:'true',WHATSAPP_MODE:'oficial',META_APP_SECRET:'emulator-only',META_WEBHOOK_VERIFY_TOKEN:'emulator-verification'});
  const firebase=initializeApp({projectId:'demo-hope-app'});
  const auth=getAuth(firebase),db=getFirestore(firebase);
  const server=buildApp(db).listen(0,'127.0.0.1');
  t.after(async()=>{server.close();await db.terminate();await deleteApp(firebase);});
  await once(server,'listening');
  const address=server.address();
  if(!address||typeof address==='string') throw Error('Servidor local indisponível');
  const url=`http://127.0.0.1:${address.port}/api/v1`;
  const request=async(path:string, method='GET',value?:unknown,idToken?:string)=>{
    const res=await fetch(url+path,{method,headers:{...(idToken?{Authorization:`Bearer ${idToken}`} :{}),...(value===undefined?{}:{'Content-Type':'application/json'})},...(value===undefined?{}:{body:JSON.stringify(value)})});
    return {status:res.status,...await res.json() as Record<string,any>};
  };
  const authRequest=async(action:string,value:object)=>{
    const res=await fetch(`http://${host}/identitytoolkit.googleapis.com/v1/accounts:${action}?key=demo-key`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)});
    return {status:res.status,data:await res.json() as Record<string,any>};
  };
  const password=randomUUID()+'aA1!';
  const email=`${randomUUID()}@example.invalid`, ordinaryEmail=`${randomUUID()}@example.invalid`;
  const admin=await auth.createUser({email,password});
  const normal=await auth.createUser({email:ordinaryEmail,password});
  const claims=['avisos','eventos','perguntas','sugestoes','presencas'];
  await auth.setCustomUserClaims(admin.uid,{hopeRole:'administrador',hopePermissions:claims});
  await db.collection('administradores').doc(admin.uid).set({nome:'Admin de teste',ativo:true,role:'administrador',permissoes:claims});
  const login=await authRequest('signInWithPassword',{email,password,returnSecureToken:true});
  assert.equal(login.status,200);
  const reset=await authRequest('sendOobCode',{requestType:'PASSWORD_RESET',email});
  assert.equal(reset.status,200);
  const token=login.data.idToken;
  const ordinary=(await authRequest('signInWithPassword',{email:ordinaryEmail,password,returnSecureToken:true})).data.idToken;

  await t.test('acesso público, login, restrições e recuperação',async()=>{
    assert.equal((await request('/avisos')).status,200);
    assert.equal((await request('/auth')).status,401);
    assert.equal((await request('/auth','GET',undefined,ordinary)).status,403);
    assert.equal((await request('/auth','GET',undefined,token)).status,200);
    assert.equal((await request('/administradores','GET',undefined,token)).status,403);
    await db.collection('administradores').doc(admin.uid).update({ativo:false});
    assert.equal((await request('/auth','GET',undefined,token)).status,403);
    await db.collection('administradores').doc(admin.uid).update({ativo:true});
    process.env.APP_CHECK_EMULATOR_BYPASS='false';
    assert.equal((await request('/avisos')).status,401);
    process.env.APP_CHECK_EMULATOR_BYPASS='true';
  });
  await t.test('superadmin concede e revoga acesso sem autopromoção',async()=>{
    const primaryEmail=`${randomUUID()}@example.invalid`;
    const primary=await auth.createUser({email:primaryEmail,password});
    await auth.setCustomUserClaims(primary.uid,{hopeRole:'superadministrador'});
    await db.collection('administradores').doc(primary.uid).set({nome:'Inicial de teste',ativo:true,role:'superadministrador',permissoes:[],inicial:true});
    const primaryToken=(await authRequest('signInWithPassword',{email:primaryEmail,password,returnSecureToken:true})).data.idToken;
    const grant={ativo:true,role:'administrador',permissoes:['avisos']};
    assert.equal((await request(`/administradores/${primary.uid}`,'PATCH',grant,primaryToken)).status,403);
    assert.equal((await request(`/administradores/${normal.uid}`,'PATCH',grant,primaryToken)).status,404);
    await db.collection('administradores').doc(normal.uid).set({nome:'Provisionada de teste',ativo:false,role:'administrador',permissoes:[]});
    assert.equal((await request(`/administradores/${normal.uid}`,'PATCH',grant,primaryToken)).status,200);
    const granted=(await authRequest('signInWithPassword',{email:ordinaryEmail,password,returnSecureToken:true})).data.idToken;
    assert.deepEqual((await request('/auth','GET',undefined,granted)).data.permissoes,['avisos']);
    assert.equal((await request(`/administradores/${normal.uid}`,'PATCH',{...grant,ativo:false},primaryToken)).status,200);
    assert.equal((await request('/auth','GET',undefined,granted)).status,403);
  });
  let eventCode='';
  await t.test('evento, publicação, janela de avisos e moderação',async()=>{
    const event=await request('/admin/eventos','POST',{titulo:'Evento do emulador',descricao:'Descrição do encontro',status:'publicado',categoria:'Encontros Hope',horario:'19:30',data:'2099-06-01',local:'Local de teste',administradorId:admin.uid,confirmacaoHabilitada:true,limiteParticipantes:1},token);
    assert.equal(event.status,201,JSON.stringify(event.error??{}));
    eventCode=event.data.id;
    assert.equal((await request(`/eventos/${eventCode}`)).data.quantidadeConfirmados,undefined);
    assert.equal((await request('/eventos?de=2099-06-01&ate=2099-06-30')).data.items[0].codigo,eventCode);
    assert.equal((await request('/eventos?de=2099-07-01&ate=2099-07-31')).data.items.length,0);
    assert.equal((await request('/admin/presencas','GET',undefined,token)).data.items[0].administradorId,admin.uid);
    assert.equal((await request('/admin/presencas','GET',undefined,ordinary)).status,403);
    for(const [status,visible] of [['publicado',true],['rascunho',false]] as const){
      const notice=await request('/admin/avisos','POST',{titulo:`Aviso ${status}`,descricao:'Notícia da comunidade',categoria:'Evento',status,eventoCodigo:eventCode,confirmacaoHabilitada:true},token);
      assert.equal(notice.status,201);
      const result=await request(`/avisos/${notice.data.id}`);
      assert.equal(result.status,visible?200:404);
      if(visible) assert.equal(result.data.eventoCodigo,eventCode);
    }
    assert.equal((await request('/perguntas','POST',{texto:'Qual é o significado do advento?'})).status,202);
    assert.equal((await request('/perguntas','POST',{texto:'Contato fictício exemplo@example.invalid'})).status,422);
    assert.equal((await request('/sugestoes','POST',{texto:'Sugiro um encontro sobre partilha.'})).status,202);
    const suggestion=await db.collection('sugestoes').limit(1).get();
    assert.ok(suggestion.docs[0].get('expiraEm').toMillis()>Date.now());
    assert.equal((await request('/sugestoes')).status,404);
    assert.equal((await request('/perguntas')).data.items.length,0);
    const pending=(await request('/admin/perguntas','GET',undefined,token)).data.items.find((x:any)=>x.texto==='Qual é o significado do advento?');
    assert.equal((await request(`/admin/perguntas/${pending.id}`,'PUT',{status:'publicado',resposta:'Um tempo de preparação.'},token)).status,200);
    assert.equal((await request(`/perguntas/${pending.id}`)).data.resposta,'Um tempo de preparação.');
  });
  await t.test('webhook assinado: concorrência, projeção, consumo e descarte',async()=>{
    assert.ok(eventCode);
    const payloadPhone='15550102030',person='Nome Fictício da Pessoa';
    await db.collection('integracoes_whatsapp').doc(admin.uid).set({modo:'oficial',ativo:true,wabaId:'1234567890',phoneNumberId:'1234567891',numero:'15550102031'});
    const [a,b]=await Promise.all([request('/presencas/iniciar','POST',{codigo:eventCode}),request('/presencas/iniciar','POST',{codigo:eventCode})]);
    assert.equal(a.status,201);assert.equal(b.status,201);
    const hook=(session:any,id:string,valid=true)=>{
      const body=new URL(session.data.url).searchParams.get('text')!.replace('Meu nome:',`Meu nome: ${person}`);
      const payload=JSON.stringify({object:'whatsapp_business_account',entry:[{id:'1234567890',changes:[{field:'messages',value:{messaging_product:'whatsapp',metadata:{phone_number_id:'1234567891'},contacts:[{profile:{name:person},wa_id:payloadPhone}],messages:[{id,from:payloadPhone,type:'text',text:{body}}]}}]}]});
      return fetch(url+'/webhooks/whatsapp',{method:'POST',headers:{'Content-Type':'application/json','X-Hub-Signature-256':`sha256=${createHmac('sha256',valid?'emulator-only':'wrong').update(payload).digest('hex')}`},body:payload});
    };
    const invalid=await hook(a,'wamid.fake-a',false);
    assert.equal(invalid.status,403);
    const responses=await Promise.all([hook(a,'wamid.fake-a'),hook(a,'wamid.fake-a'),hook(b,'wamid.fake-b')]);
    assert.ok(responses.every(res=>res.status===200));
    const stored=await Promise.all(['sessoes_confirmacao_temporarias','webhooks_processados_temporarios','eventos','auditoria'].map(name=>db.collection(name).get()));
    const serialized=JSON.stringify(stored.flatMap(s=>s.docs.map(d=>[d.id,d.data()])));
    assert.ok(!serialized.includes(person)&&!serialized.includes(payloadPhone)&&!serialized.includes('wamid.fake'));
    assert.equal((await request(`/eventos/${eventCode}`)).data.quantidadeConfirmados,undefined);
    const status=await Promise.all([a,b].map(v=>request('/presencas/status','POST',{referencia:v.data.referencia})));
    assert.deepEqual(status.map(v=>v.data.status).sort(),['confirmado','lotado']);
    assert.equal((await request('/presencas/status','POST',{referencia:a.data.referencia})).status,404);
  });
});
