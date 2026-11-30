import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chapterVerses,createDailyReadings,parseCitation} from './daily-readings';

test('referências litúrgicas e numeração bíblica',()=>{
  assert.deepEqual(parseCitation('1 Cor 1,3-9'),{book:'1CO',parts:[{chapter:1,start:3,end:9}]});
  assert.deepEqual(parseCitation('Sl 79(80)'),{book:'PSA',parts:[{chapter:80}]});
  assert.deepEqual(parseCitation('Jó 1,6'),{book:'JOB',parts:[{chapter:1,start:6,end:6}]});
  assert.deepEqual(parseCitation('Ap 20,1-4.11-21,2'),{book:'REV',parts:[{chapter:20,start:1,end:4},{chapter:20,start:11},{chapter:21,start:1,end:2}]});
  assert.deepEqual(parseCitation('Fm 7-20'),{book:'PHM',parts:[{chapter:1,start:7,end:20}]});
  assert.equal(parseCitation('Mt 4,22-18'),null);
});

const chapter=`<div class="main"><div class="p">
  <span class="verse" id="V18">18 </span>Verso &amp; texto.<a class="notemark">†<span class="popup">Nota</span></a>
  </div><div class="s1">Título editorial</div><div class="p">
  <span class="verse" id="V19">19 </span>Outro verso.</div>
  <ul class="tnav"><li>Link externo</li></ul><p>Rodapé</p></div>`;

test('extrai texto puro e não inclui notas, títulos nem rodapé do eBible',()=>{
  assert.deepEqual([...chapterVerses(chapter)],[[18,'Verso & texto.'],[19,'Outro verso.']]);
});

test('a fonte do calendário fornece só referências; o texto vem do eBible e é armazenado em cache',async()=>{
  const calls:string[]=[];
  const request:typeof fetch=async(input)=>{
    const url=String(input);
    calls.push(url);
    if(url.includes('ebible.org')) return new Response(chapter);
    return Response.json({data:'30/11/2026',celebracoes:[{
      liturgia:'Santo André',cor:'Vermelho',principal:true,leituras:[
        {tipo:'extra',rotulo:'Aclamação',opcoes:[{texto:'Ignorar'}]},
        {tipo:'evangelho',rotulo:'Evangelho',opcoes:[{referencia:'Mt 4,18-19',texto:'Não republicar'}]},
      ],
    }]});
  };
  const load=createDailyReadings(request);
  const [a,b]=await Promise.all([load('2026-11-30'),load('2026-11-30')]);
  assert.deepEqual(a,b);
  assert.deepEqual(a?.leituras,[{tipo:'evangelho',rotulo:'Evangelho',referencia:'Mt 4,18-19',texto:'Verso & texto. Outro verso.'}]);
  assert.deepEqual(calls,['https://liturgia.up.railway.app/v3/30-11-2026','https://ebible.org/porbrbsl/MAT04.htm']);
});
