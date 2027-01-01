import AsyncStorage from '@react-native-async-storage/async-storage';
import {dehydrate,hashKey,hydrate,type QueryClient,type DehydratedState} from '@tanstack/react-query';
import {useEffect} from 'react';

const key='hope.public-cache.v2';
const maxAge=6*60*60*1000;

export function usePublicCache(client:QueryClient) {
  useEffect(()=>{
    let mounted=true;
    let timer:ReturnType<typeof setTimeout>|undefined;
    let unsubscribe:(()=>void)|undefined;
    void AsyncStorage.removeItem('hope.public-cache.v1').catch(()=>{});
    void AsyncStorage.getItem(key).then(value=>{
      if(!mounted||!value||value.length>=512_000) return;
      const parsed=JSON.parse(value);
      if(typeof parsed.savedAt==='number'&&Date.now()-parsed.savedAt<maxAge&&Array.isArray(parsed.state?.queries)){
        const queries=(parsed.state as DehydratedState).queries.filter(entry=>{
          const age=Date.now()-entry.state.dataUpdatedAt;
          return Array.isArray(entry.queryKey)&&allowed(entry.queryKey)&&hashKey(entry.queryKey)===entry.queryHash
            &&entry.state.status==='success'&&age>=0&&age<maxAge;
        });
        hydrate(client,{queries,mutations:[]});
      }else{
        void AsyncStorage.removeItem(key).catch(()=>{});
      }
    }).catch(()=>{}).finally(()=>{
      if(!mounted) return;
      unsubscribe=client.getQueryCache().subscribe(event=>{
        if(event.type!=='updated'||!allowed(event.query.queryKey)) return;
        if(timer) clearTimeout(timer);
        timer=setTimeout(()=>{
          const state=dehydrate(client,{
            shouldDehydrateMutation:()=>false,
            shouldDehydrateQuery:q=>allowed(q.queryKey)&&q.state.status==='success'&&Date.now()-q.state.dataUpdatedAt<maxAge,
          });
          const content=JSON.stringify({savedAt:Date.now(),state},(field,value)=>
            field==='quantidadeConfirmados'||field==='limiteParticipantes'?undefined:value);
          if(content.length<512_000) void AsyncStorage.setItem(key,content).catch(()=>{});
        },550);
      });
    });
    return ()=>{mounted=false;unsubscribe?.();if(timer) clearTimeout(timer);};
  },[client]);
}
function allowed(key:readonly unknown[]) {
  return typeof key[0]==='string'&&['public','public-detail','daily'].includes(key[0])&&key[1]!=='sugestoes';
}
