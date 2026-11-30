import {ApiError} from '../http';

const email=/[\p{L}\d._%+-]+[\s]*@[\s]*[\p{L}\d.-]+\.[\p{L}]{2,}/iu;
const cpf=/(?<!\d)\d{3}[.\s]?\d{3}[.\s]?\d{3}[-\s]?\d{2}(?!\d)/u;
const phone=/(?<!\d)(?:\+?55[\s.-]?)?(?:\(?\d{2}\)?[\s.-]?)?(?:9\d{4}|\d{4})[-.\s]?\d{4}(?!\d)/u;
const personal=/(?<!\p{L})(?:meu nome (?:completo )?[ée]|me chamo|meu endere[cç]o|meu rg)(?!\p{L})/iu;
const normalize=(str:string)=>str.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[013457@$]/g,c=>({'0':'o','1':'i','3':'e','4':'a','5':'s','7':'t','@':'a','$':'s'}[c]??c)).replace(/(.)\1{2,}/g,'$1');
const defaults=[{termo:'caralho',nivel:'suspeito'},{termo:'merda',nivel:'suspeito'},{termo:'puta',nivel:'suspeito'},{termo:'foder',nivel:'suspeito'},{termo:'porra',nivel:'suspeito'}];
export function moderate(text:string, terms:{termo:string;nivel:string}[]=[]){
  const clean=text.normalize('NFKC').replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/gu,'');
  if(email.test(clean)||cpf.test(clean)||phone.test(clean)||personal.test(clean)) throw new ApiError(422,'DADOS_PESSOAIS','Remova possíveis dados pessoais antes de enviar.');
  const tokens=normalize(clean).match(/[a-z]+/g)??[];
  const configured=new Map([...defaults,...terms].map(term=>[normalize(term.termo).replace(/[^a-z]/g,''),term.nivel]));
  let suspicious=false;
  for(const [term,level] of configured) {
    if(term.length<3) continue;
    const found=tokens.some((token,i)=>{
      if(token===term) return true;
      let combined=token;
      for(let j=i+1; j<tokens.length && combined.length<term.length && term.startsWith(combined);j++){
        combined+=tokens[j];
        if(combined===term) return true;
      }
      return false;
    });
    if(found&&level==='bloqueado') throw new ApiError(422,'MODERACAO','Revise o conteúdo antes de enviar.');
    if(found) suspicious=true;
  }
  return {texto:clean,moderacao:suspicious?'suspeito':'permitido'};
}
