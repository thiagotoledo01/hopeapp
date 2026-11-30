import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {assertFails,initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {getMetadata,ref,uploadBytes} from 'firebase/storage';

test('Storage rejeita upload e leitura de clientes sem conta e com claims',async()=>{
  const address=new URL(`http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST || '127.0.0.1:9199'}`);
  const env=await initializeTestEnvironment({
    projectId:'demo-hope-app',
    storage:{host:address.hostname,port:Number(address.port),rules:await readFile(new URL('../../storage.rules',import.meta.url),'utf8')},
  });
  try{
    for (const context of [env.unauthenticatedContext(),env.authenticatedContext('admin-teste',{hopeRole:'superadministrador'})]){
      const file=ref(context.storage('gs://demo-hope-app.appspot.com'),'teste-ajuste.txt');
      await assertFails(getMetadata(file));
      await assertFails(uploadBytes(file,new Uint8Array([1,2,3]),{contentType:'text/plain'}));
    }
  } finally{
    await env.cleanup();
  }
});
