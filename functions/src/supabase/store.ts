import { randomUUID } from 'node:crypto';
import { Pool, type QueryResult } from 'pg';
import { Timestamp, type Firestore } from 'firebase-admin/firestore';

type Data = Record<string, any>;
type Sql = {query: (text:string, values?:unknown[])=>Promise<QueryResult>};
const table = 'hope_private.documents';
const tag = '$hopeTimestampMs';

function encode(value:unknown):unknown {
  if(value instanceof Timestamp) return {[tag]:value.toMillis()};
  if(Array.isArray(value)) return value.map(encode);
  if(value&&typeof value==='object') return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,encode(item)]));
  return value;
}
function decode(value:any):any {
  if(Array.isArray(value)) return value.map(decode);
  if(value&&typeof value==='object'){
    if(Object.keys(value).length===1&&typeof value[tag]==='number') return Timestamp.fromMillis(value[tag]);
    return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,decode(item)]));
  }
  return value;
}
function expiry(data:Data):Date|null {
  return data.expiraEm instanceof Timestamp ? data.expiraEm.toDate() : null;
}

class Snapshot {
  constructor(readonly id:string,readonly body?:Data){}
  get exists(){return this.body!==undefined;}
  data(){return this.body;}
  get(path:string):any {return path.split('.').reduce((value,key)=>value?.[key],this.body);}
}

class Doc {
  constructor(readonly sql:Sql,readonly collectionPath:string,readonly id:string){
    if(!id||id.includes('/')) throw new Error('Identificador de documento inválido.');
  }
  collection(name:string){return new Collection(this.sql,`${this.collectionPath}/${this.id}/${name}`);}
  async get(sql=this.sql){
    const result=await sql.query(`select body from ${table} where collection=$1 and id=$2`,[this.collectionPath,this.id]);
    return new Snapshot(this.id,result.rows[0] ? decode(result.rows[0].body) : undefined);
  }
  async write(sql:Sql, action:'set'|'create'|'update'|'delete', data?:Data){
    if(action==='delete'){
      await sql.query(`delete from ${table} where collection=$1 and id=$2`,[this.collectionPath,this.id]);
      return;
    }
    if(!data) throw new Error('Documento sem dados.');
    const values=[this.collectionPath,this.id,JSON.stringify(encode(data)),expiry(data)];
    if(action==='update'){
      const result=await sql.query(`update ${table} set body=body || $3::jsonb, expires_at=case when $3::jsonb ? 'expiraEm' then $4::timestamptz else expires_at end where collection=$1 and id=$2`,values);
      if(!result.rowCount) throw new Error('Documento não encontrado para atualização.');
      return;
    }
    const conflict=action==='set'?' on conflict(collection,id) do update set body=excluded.body,expires_at=excluded.expires_at':'';
    await sql.query(`insert into ${table}(collection,id,body,expires_at) values ($1,$2,$3::jsonb,$4)${conflict}`,values);
  }
  set(data:Data){return this.write(this.sql,'set',data);}
  create(data:Data){return this.write(this.sql,'create',data);}
  update(data:Data){return this.write(this.sql,'update',data);}
  delete(){return this.write(this.sql,'delete');}
}

const sqlFields:Record<string,string> = {
  data:"(body ->> 'data') collate \"C\"",
  publicadoEm:"(body ->> 'publicadoEm') collate \"C\"",
  criadoEm:"(body ->> 'criadoEm') collate \"C\"",
  administradorId:"(body ->> 'administradorId') collate \"C\"",
  eventoCodigo:"(body ->> 'eventoCodigo') collate \"C\"",
  inscricaoId:"(body ->> 'inscricaoId') collate \"C\"",
};
type Direction = 'asc'|'desc';
type Predicate = [string,'=='|'>='|'<=',unknown];
class Collection {
  constructor(readonly sql:Sql,readonly path:string,readonly filters:Predicate[]=[],readonly order:[string,Direction][]=[],readonly count?:number,readonly cursor?:unknown[]){}
  doc(id:string=randomUUID()){return new Doc(this.sql,this.path,id);}
  async add(data:Data){const doc=this.doc();await doc.create(data);return doc;}
  where(field:string, operator:Predicate[1], value:unknown){
    return new Collection(this.sql,this.path,[...this.filters,[field,operator,value]],this.order,this.count,this.cursor);
  }
  orderBy(field:unknown,direction:Direction='asc'){
    return new Collection(this.sql,this.path,this.filters,[...this.order,[typeof field==='string'?field:'id',direction]],this.count,this.cursor);
  }
  limit(count:number){return new Collection(this.sql,this.path,this.filters,this.order,count,this.cursor);}
  startAfter(...cursor:unknown[]){return new Collection(this.sql,this.path,this.filters,this.order,this.count,cursor);}
  async get(sql=this.sql){
    const bind:unknown[]=[this.path];
    const parameter=(value:unknown)=>`$${bind.push(value)}`;
    const column=(field:string)=>{
      if(field==='id') return 'id';
      if(!Object.hasOwn(sqlFields,field)) throw new Error('Ordenação ou filtro não suportado.');
      return sqlFields[field];
    };
    const conditions=['collection=$1','(expires_at is null or expires_at>now())'];
    for(const [field,operator,value] of this.filters){
      const op=operator==='=='?'=':operator==='>='?'>=':operator==='<='?'<=':null;
      if(!op) throw new Error('Filtro não suportado.');
      conditions.push(`${column(field)} ${op} ${parameter(value)}`);
    }
    const order=this.order.length?this.order:[['id','asc'] as [string,Direction]];
    for(const [field] of order) conditions.push(`${column(field)} is not null`);
    if(this.cursor){
      if(order.length!==this.cursor.length||order.some(([,dir])=>dir!==order[0][1])) throw new Error('Cursor inválido.');
      conditions.push(`(${order.map(([f])=>column(f)).join(',')}) ${order[0][1]==='asc'?'>':'<'} (${this.cursor.map(parameter).join(',')})`);
    }
    const sort=order.map(([field,direction])=>`${column(field)} ${direction==='desc'?'desc':'asc'}`).join(',');
    const result=await sql.query(`select id,body from ${table} where ${conditions.join(' and ')} order by ${sort}${this.count===undefined?'':` limit ${parameter(this.count)}`}`,bind);
    const docs=result.rows.map(row=>new Snapshot(row.id,decode(row.body)));
    return {docs,size:docs.length};
  }
}

type Operation = (sql:Sql)=>Promise<unknown>;
class Writes {
  private readonly pending:Operation[]=[];
  constructor(readonly sql?:Sql){}
  get(doc:Doc|Collection){if(!this.sql) throw new Error('Leitura fora de uma transação.');return doc.get(this.sql);}
  set(doc:Doc,data:Data){this.pending.push(sql=>doc.write(sql,'set',data));return this;}
  create(doc:Doc,data:Data){this.pending.push(sql=>doc.write(sql,'create',data));return this;}
  update(doc:Doc,data:Data){this.pending.push(sql=>doc.write(sql,'update',data));return this;}
  delete(doc:Doc){this.pending.push(sql=>doc.write(sql,'delete'));return this;}
  async flush(sql:Sql){for(const operation of this.pending) await operation(sql);}
}

type Conn = Sql & {release():void};
export type ConnectionPool = Sql & {connect:()=>Promise<Conn>};
export class PostgresStore {
  constructor(readonly pool:ConnectionPool){}
  // O contrato estreito é o subconjunto usado pelas rotas; rotas e testes legados não mudam.
  asStore():Firestore{return this as unknown as Firestore;}
  collection(path:string){return new Collection(this.pool,path);}
  doc(path:string){const index=path.lastIndexOf('/');return this.collection(path.slice(0,index)).doc(path.slice(index+1));}
  batch(){
    const writes=new Writes();
    return Object.assign(writes,{commit:()=>this.runTransaction(async tx=>writes.flush(tx.sql!))});
  }
  async runTransaction<T>(callback:(tx:Writes)=>Promise<T>):Promise<T>{
    for(let attempt=0;;attempt++){
      const conn=await this.pool.connect();
      try{
        await conn.query('begin isolation level serializable');
        const writes=new Writes(conn);
        const result=await callback(writes);
        await writes.flush(conn);
        await conn.query('commit');
        return result;
      }catch(error){
        await conn.query('rollback').catch(()=>{});
        const code=(error as {code?:string}).code;
        if(attempt>=5||!code||!['40001','40P01','23505'].includes(code)) throw error;
      }finally{
        conn.release();
      }
      await new Promise(resolve=>setTimeout(resolve,8*(attempt+1)+Math.floor(Math.random()*19)));
    }
  }
}

export function connectStore(url:string) {
  const parsed=new URL(url);
  if(!['postgresql:','postgres:'].includes(parsed.protocol)||parsed.searchParams.has('sslmode')||parsed.searchParams.has('sslrootcert')) throw Error('Configure DATABASE_URL PostgreSQL sem parâmetros SSL; o servidor verifica o certificado separadamente.');
  const local=['localhost','127.0.0.1','[::1]'].includes(parsed.hostname);
  const pool=new Pool({connectionString:url,ssl:local&&process.env.NODE_ENV!=='production'&&process.env.HOPE_DB_LOCAL_INSECURE==='true'?false:{rejectUnauthorized:true, ...(process.env.SUPABASE_DB_CA ? {ca:process.env.SUPABASE_DB_CA.replace(/\\n/g,'\n')} : {})},max:8,connectionTimeoutMillis:5000});
  pool.on('error',()=>console.error('hope_pool_conexao_falhou'));
  return {store:new PostgresStore(pool),pool};
}
