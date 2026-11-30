import assert from 'node:assert/strict';
import {test} from 'node:test';
import {localInstant} from '../content';
import {moderate} from '../moderation';
import {openapi} from '../openapi';
import {schemas} from '../../../packages/shared/src';
import {ApiError} from '../http';

test('datas preservam a hora local e convertem para UTC',()=>{
  assert.equal(localInstant('2026-12-14','19:30','America/Sao_Paulo'),'2026-12-14T22:30:00.000Z');
  assert.throws(()=>localInstant('2026-03-08','02:30','America/New_York'),ApiError);
});
test('filtro rejeita telefone, CPF, e-mail e indícios explícitos de identificação',()=>{
  for(const value of ['Contato fictício: exemplo@example.invalid','Telefone ilustrativo: (11) 90000-0000','CPF artificial 000.000.000-00','Meu nome é um exemplo']){
    assert.throws(()=>moderate(value),(e:unknown)=>e instanceof ApiError&&e.code==='DADOS_PESSOAIS');
  }
  assert.equal(moderate('Gosto do tema de computação.').moderacao,'permitido');
  assert.equal(moderate('Evitar m-3-r-d-4.').moderacao,'suspeito');
  assert.throws(()=>moderate('Exemplo: p.@.l.@.vvv.r.@.',[{termo:'palavra',nivel:'bloqueado'}]),ApiError);
});
test('galeria recusa esquemas inseguros e URLs com credenciais',()=>{
  const row={titulo:'Galeria local',data:'2026-12-14',categoria:'Encontros Hope'};
  assert.equal(schemas.galeria.safeParse({...row,url:'http://example.invalid/'}).success,false);
  assert.equal(schemas.galeria.safeParse({...row,url:'https://user:pass@example.invalid/'}).success,false);
  assert.equal(schemas.galeria.safeParse({...row,url:'https://example.invalid/'}).success,true);
});
test('OpenAPI documenta autenticação, App Check e assinatura independente',()=>{
  assert.equal(openapi.openapi,'3.1.0');
  assert.ok(openapi.paths['/webhooks/whatsapp']);
  assert.ok(openapi.components.securitySchemes.metaSignature);
});
