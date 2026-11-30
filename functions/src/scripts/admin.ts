import {randomBytes} from 'node:crypto';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {z} from 'zod';
import {permissions} from '../../../packages/shared/src';
import {setGrant} from '../admin';

async function main(){
  const [action,projectId,uid]=process.argv.slice(2);
  if(!projectId||!['provisionar','ativar','desativar','revogar'].includes(action)) throw Error('Sintaxe inválida.');
  if(projectId.startsWith('demo-')) {
    if(!process.env.FIREBASE_AUTH_EMULATOR_HOST||!process.env.FIRESTORE_EMULATOR_HOST) throw Error('Informe os hosts dos emuladores.');
  }else if(process.env.FIREBASE_AUTH_EMULATOR_HOST||process.env.FIRESTORE_EMULATOR_HOST) throw Error('Não misture emulador e produção.');
  initializeApp({projectId});
  const auth=getAuth(),db=getFirestore();
  if(action==='provisionar'){
    const people=[['Thiago','THIAGO'],['Rodrigo','RODRIGO'],['Alice','ALICE'],['Marina','MARINA']].map(([nome,env],i)=>({
      nome,email:z.email().parse(process.env[`HOPE_ADMIN_${env}_EMAIL`]).toLowerCase(),inicial:i===0
    }));
    if(new Set(people.map(person=>person.email)).size!==4) throw Error('E-mails repetidos.');
    for(const {nome,email,inicial} of people){
      let user;
      try{
        user=await auth.createUser({email,displayName:nome,password:randomBytes(32).toString('base64url')+'aA1!',disabled:true});
      }catch(error){
        if((error as {code?:string}).code!=='auth/email-already-exists'||process.env.HOPE_ADOPT_EXISTING!=='SIM') throw error;
        // Adoção explícita: invalida credenciais anteriores antes de conceder acesso.
        const existing=await auth.getUserByEmail(email);
        if((await db.collection('administradores').doc(existing.uid).get()).exists) continue;
        user=await auth.updateUser(existing.uid,{password:randomBytes(32).toString('base64url')+'aA1!',disabled:true});
        await auth.revokeRefreshTokens(user.uid);
      }
      const grant={ativo:true,role:inicial?'superadministrador' as const:'administrador' as const,permissoes:permissions.filter(p=>inicial||p!=='auditoria'&&p!=='moderacao')};
      await db.collection('administradores').doc(user.uid).create({nome,inicial,...grant,ativo:false});
      await setGrant(db,user.uid,grant,'script',true);
      console.info(`Conta preparada: ${nome}. Use a recuperação de senha.`);
    }
  }else{
    if(!uid||!/^[\w-]{1,128}$/.test(uid)) throw Error('Informe o UID.');
    const record=await db.collection('administradores').doc(uid).get();
    if(!record.exists) throw Error('Conta administrativa não encontrada.');
    if(action==='revogar') await auth.revokeRefreshTokens(uid);
    else await setGrant(db,uid,{ativo:action==='ativar',role:record.get('role'),permissoes:record.get('permissoes')},'script',true);
    console.info('Operação concluída.');
  }
}
main().catch(()=>{console.error('Falha no procedimento administrativo. Confira o projeto, as permissões, configuração e registros já criados.');process.exitCode=1;});
