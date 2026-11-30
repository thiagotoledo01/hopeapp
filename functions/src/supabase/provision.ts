import {z} from 'zod';
import {permissions} from '../../../packages/shared/src';
import {createAdmin,setGrant} from '../admin';
import {openSupabase} from './runtime';

async function main(){
  const [command,uid]=process.argv.slice(2);
  if(!['inicial','provisionar','ativar','desativar','revogar'].includes(command)) throw Error('Comando inválido.');
  const runtime=openSupabase();
  try{
    await runtime.validateDatabase();
    const db=runtime.store.asStore();
    if(command==='provisionar'||command==='inicial'){
      const roster=[['Thiago','THIAGO'],['Rodrigo','RODRIGO'],['Alice','ALICE'],['Marina','MARINA']];
      const users=(command==='inicial'?roster.slice(0,1):roster).map(([nome,key],index)=>({
        nome,email:z.email().parse(process.env[`HOPE_ADMIN_${key}_EMAIL`]).toLowerCase(),inicial:index===0,
      }));
      if(new Set(users.map(user=>user.email)).size!==users.length) throw Error('E-mails repetidos.');
      for(const {nome,email,inicial} of users){
        const grant={ativo:true,role:inicial?'superadministrador' as const:'administrador' as const,permissoes:permissions.filter(p=>inicial||p!=='auditoria'&&p!=='moderacao')};
        await createAdmin(db,{nome,email,...grant},'script',runtime.identity,inicial);
        console.info(`Conta preparada: ${nome}. Use a recuperação de senha.`);
      }
      return;
    }
    const id=z.uuid().parse(uid), ref=db.collection('administradores').doc(id);
    const existing=(await ref.get()).data();
    if(!existing) throw Error('Conta administrativa não encontrada.');
    if(command==='revogar'){
      await db.runTransaction(async tx=>{
        const doc=await tx.get(ref);
        if(!doc.exists|| (doc.get('bloqueioAlteracao')?.ate??0)>Date.now()) throw Error('A conta está sendo atualizada.');
        tx.update(ref,{sessaoValidaDesde:Date.now()});
        tx.create(db.collection('auditoria').doc(),{administradorId:'script',acao:'revogar',recurso:'administradores',id,data:new Date().toISOString()});
      });
    }else{
      await setGrant(db,id,{ativo:command==='ativar',role:existing.role,permissoes:existing.permissoes},'script',true,runtime.identity);
    }
    console.info('Operação concluída.');
  }finally{
    await runtime.pool.end();
  }
}
main().catch(()=>{console.error('Falha no provisionamento. Revise o comando, os e-mails, as credenciais e registros já criados.');process.exitCode=1;});
