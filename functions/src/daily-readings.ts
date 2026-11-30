import {parse,type DefaultTreeAdapterTypes as Html} from 'parse5';
import {z} from 'zod';

const books:Record<string,string>=Object.fromEntries(
  ('Gn:GEN Ex:EXO Lv:LEV Nm:NUM Dt:DEU Js:JOS Jz:JDG Rt:RUT 1Sm:1SA 2Sm:2SA 1Rs:1KI 2Rs:2KI 1Cr:1CH 2Cr:2CH Esd:EZR Neh:NEH Ne:NEH Tb:TOB Jt:JDT Est:EST 1Mc:1MA 2Mc:2MA Jó:JOB Sl:PSA Pr:PRO Ecl:ECC Ct:SNG Sb:WIS Eclo:SIR Is:ISA Jr:JER Lm:LAM Br:BAR Ez:EZK Dn:DAN Os:HOS Jl:JOL Am:AMO Ab:OBA Jn:JON Mq:MIC Na:NAM Hab:HAB Hc:HAB Sf:ZEP Ag:HAG Zc:ZEC Ml:MAL Mt:MAT Mc:MRK Lc:LUK Jo:JHN At:ACT Rm:ROM 1Cor:1CO 2Cor:2CO Gl:GAL Ef:EPH Fl:PHP Cl:COL 1Ts:1TH 2Ts:2TH 1Tm:1TI 2Tm:2TI Tt:TIT Fm:PHM Hb:HEB Tg:JAS 1Pd:1PE 2Pd:2PE 1Jo:1JN 2Jo:2JN 3Jo:3JN Jd:JUD Ap:REV')
    .split(' ').map(entry=>entry.split(':')),
);
const singleChapter=new Set(['OBA','PHM','2JN','3JN','JUD']);
type Slice={chapter:number;start?:number;end?:number};

export function parseCitation(value:string) {
  const match=/^([1-3]?\s*[\p{L}]+)\s+(.+)$/u.exec(value.normalize('NFC').trim());
  if(!match||!Object.hasOwn(books,match[1].replace(/\s/g,''))) return null;
  const book=books[match[1].replace(/\s/g,'')];
  let label=match[2].replace(/\s/g,'').replace(/[–—]/g,'-').split(/\([Rr]\..*$/)[0];
  if(book==='PSA') label=label.replace(/^\d+\((\d+)[A-Za-z]?\)/,'$1').replace(/^(\d+)[AB](?=,|$)/,'$1');
  const parts:Slice[]=[];
  const sections=label.split(';');
  for(const section of sections){
    const chapterAndVerses=/^(\d+)(?:,([\da-fA-F.-]+))?$/.exec(section);
    let chapter:number, verses:string|undefined;
    if(singleChapter.has(book)&&!section.includes(',')){chapter=1;verses=section;}
    else if(chapterAndVerses){chapter=Number(chapterAndVerses[1]);verses=chapterAndVerses[2];}
    else {
      const across=/^(\d+),(?:([\da-f.-]+)\.)?(\d+)[a-f]?-(\d+),(\d+)[a-f]?$/i.exec(section);
      if(!across) return null;
      const [,fromRaw,earlier,startRaw,toRaw,endRaw]=across;
      const [from,start,to,end]=[fromRaw,startRaw,toRaw,endRaw].map(Number);
      if(from<1||to<=from||to-from>2||to>150||start<1||end<1||start>176||end>176) return null;
      if(earlier){
        const prefix=parseCitation(`${match[1]} ${from},${earlier}`);
        if(!prefix) return null;
        parts.push(...prefix.parts);
      }
      parts.push({chapter:from,start});
      for(let n=from+1;n<to;n++) parts.push({chapter:n});
      parts.push({chapter:to,start:1,end});
      continue;
    }
    if(chapter<1||chapter>150) return null;
    if(!verses){parts.push({chapter});continue;}
    for(const fragment of verses.split('.')){
      const range=/^(\d+)[a-f]?(?:-(\d+)[a-f]?)?$/i.exec(fragment);
      if(!range) return null;
      const start=Number(range[1]), end=Number(range[2]??range[1]);
      if(start<1||end<start||end>176) return null;
      parts.push({chapter,start,end});
    }
  }
  return parts.length&&parts.length<=24&&new Set(parts.map(p=>p.chapter)).size<=4?{book,parts}:null;
}

export function chapterVerses(html:string) {
  const attr=(node:Html.Node,key:string)=>'attrs' in node?node.attrs.find(a=>a.name===key)?.value??'':'';
  const classes=(node:Html.Node)=>attr(node,'class').split(/\s+/);
  const children=(node:Html.Node)=>'childNodes' in node?node.childNodes:[];
  const find=(node:Html.Node):Html.Node|undefined=>{
    if(classes(node).includes('main')) return node;
    for(const child of children(node)){const found=find(child);if(found) return found;}
  };
  const main=find(parse(html));
  const verses=new Map<number,string>();
  let current:number|undefined;
  let finished=false;
  const walk=(node:Html.Node)=>{
    if(finished) return;
    const tags=classes(node);
    if(current&&tags.some(c=>['footnote','tnav','bottomnav'].includes(c))){finished=true;return;}
    if(tags.some(c=>['footnote','notemark','popup','tnav','bottomnav'].includes(c))) return;
    if(tags.some(c=>/^(?:chapterlabel|s[1-9]?|ms[1-9]?|r|d|sp)$/.test(c))) return;
    const marker=tags.includes('verse')&&/^V(\d+)$/.exec(attr(node,'id'));
    if(marker){current=Number(marker[1]);if(!verses.has(current)) verses.set(current,'');return;}
    if(current&&'value' in node){verses.set(current,verses.get(current)+node.value);return;}
    if(current&&'tagName' in node&&['div','br','p'].includes(node.tagName)) verses.set(current,verses.get(current)+' ');
    for(const child of children(node)) walk(child);
  };
  if(main) walk(main);
  return new Map([...verses].map(([n,v])=>[n,v.replace(/\s+/g,' ').trim()]).filter(([,v])=>v) as [number,string][]);
}

function cache<T>(limit:number, ttl:number) {
  const entries=new Map<string,{expires:number;value:Promise<T>}>();
  return (key:string,load:()=>Promise<T>)=>{
    const previous=entries.get(key);
    if(previous&&previous.expires>Date.now()) return previous.value;
    entries.delete(key);
    if(entries.size>=limit) entries.delete(entries.keys().next().value!);
    const value=load().catch(error=>{if(entries.get(key)?.value===value) entries.delete(key);throw error;});
    entries.set(key,{expires:Date.now()+ttl,value});
    return value;
  };
}

const calendar=z.object({
  data:z.string(),
  celebracoes:z.array(z.object({
    liturgia:z.string().trim().min(1).max(180),cor:z.string().trim().max(40),principal:z.boolean(),
    leituras:z.array(z.object({
      tipo:z.string(),rotulo:z.string().trim().min(1).max(80),
      opcoes:z.array(z.object({referencia:z.string().trim().min(1).max(150).nullish()})).max(12),
    })).max(24),
  })).max(24),
});

async function download(address:string, request:typeof fetch) {
  const response=await request(address,{signal:AbortSignal.timeout(6500),redirect:'error'});
  if(response.status===404) return null;
  if(!response.ok) throw new Error('Fonte de leitura indisponível.');
  const body=await response.text();
  if(body.length>1_000_000) throw new Error('Resposta da fonte excede o limite.');
  return body;
}

const kinds=new Set(['leitura','salmo','evangelho']);
export function createDailyReadings(request:typeof fetch=fetch) {
  const chapterCache=cache<Map<number,string>>(220,24*60*60*1000);
  const dayCache=cache<DailyReadingDay|null>(60,60*60*1000);
  const getChapter=(book:string,chapter:number)=>chapterCache(`${book}:${chapter}`,async()=>{
    const padded=String(chapter).padStart(book==='PSA'?3:2,'0');
    const body=await download(`https://ebible.org/porbrbsl/${book}${padded}.htm`,request);
    return body===null?new Map():chapterVerses(body);
  });
  async function passage(reference:string) {
    const parsed=parseCitation(reference);
    if(!parsed) return null;
    const selected=await Promise.all(parsed.parts.map(async({chapter,start,end})=>{
      const verses=await getChapter(parsed.book,chapter);
      if(!verses.size) return null;
      const last=end??Math.max(...verses.keys());
      const relevant=Array.from({length:Math.max(0,last-(start??1)+1)},(_,i)=>verses.get(i+(start??1)));
      return relevant.length&&relevant.every(Boolean)?relevant.join(' '):null;
    }));
    return selected.every(Boolean)?selected.join('\n\n'):null;
  }
  return (date:string)=>dayCache(date,async()=>{
    const [year,month,day]=date.split('-');
    const body=await download(`https://liturgia.up.railway.app/v3/${day}-${month}-${year}`,request);
    if(body===null) return null;
    const source=calendar.parse(JSON.parse(body));
    if(source.data!==`${day}/${month}/${year}`) throw new Error('Data litúrgica não corresponde à consulta.');
    const celebration=source.celebracoes.find(c=>c.principal)??source.celebracoes[0];
    if(!celebration) return null;
    const readings=await Promise.all(celebration.leituras.filter(r=>kinds.has(r.tipo)).slice(0,10).flatMap(r=>
      r.opcoes.flatMap(o=>o.referencia?[o.referencia]:[]).slice(0,2).map(async(reference,index)=>({
        tipo:r.tipo, rotulo:index?`${r.rotulo} (opção ${index+1})`:r.rotulo,
        referencia:reference,texto:await passage(reference),
      })),
    ));
    if(!readings.length) return null;
    return {data:date,titulo:celebration.liturgia,cor:celebration.cor,leituras:readings};
  });
}

type DailyReadingDay={data:string;titulo:string;cor:string;leituras:{tipo:string;rotulo:string;referencia:string;texto:string|null}[]};
export const dailyReadings=createDailyReadings();
