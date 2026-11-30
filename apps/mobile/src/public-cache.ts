import AsyncStorage from '@react-native-async-storage/async-storage';
import {dehydrate,hydrate,type QueryClient} from '@tanstack/react-query';
import {useEffect} from 'react';

const key='hope.public-cache.v1';
const maxAge=6*60*60*1000;

export function usePublicCache(client:QueryClient) {
  useEffect(()=>{
    let mounted=true;
    let timer:ReturnType<typeof setTimeout>|undefined;
    let unsubscribe:(()=>void)|undefined;
    void AsyncStorage.getItem(key).then(value=>{
      if(!mounted||!value) return;
      const parsed=JSON.parse(value);
      if(typeof parsed.savedAt==='number'&&Date.now()-parsed.savedAt<maxAge&&Array.isArray(parsed.state?.queries)){
        parsed.state.queries=parsed.state.queries.filter((entry:{state:{dataUpdatedAt:number}})=>Date.now()-entry.state.dataUpdatedAt<maxAge);
        hydrate(client,parsed.state);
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
          const content=JSON.stringify({savedAt:Date.now(),state});
          if(content.length<512_000) void AsyncStorage.setItem(key,content).catch(()=>{});
        },550);
      });
    });
    return ()=>{mounted=false;unsubscribe?.();if(timer) clearTimeout(timer);};
  },[client]);
}
function allowed(key:readonly unknown[]) {
  return ['public','public-detail','daily'].includes(String(key[0]))&&key[1]!=='sugestoes';
}
