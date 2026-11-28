/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated Convex fixture; no store connection. */
import {createSession498} from './498-session';
import {createSession495} from './495-session';
import {makeFunctionReference} from 'convex/server';
import {dispatchKey} from '@/convex/operations/dispatchContracts';
export async function createSession524(origin='balcao:before'){
  const [section,stage]=origin.split(':');
  const f=['mesa','encomenda','delivery'].includes(section)?await createSession495(section+':'+(stage ?? 'before')):await createSession498(origin);
  await f.t.run(async(ctx:any)=>{
    const order=(await ctx.db.query('pedidos').collect()).find((row:any)=>row.numero==='000024');
    const actor=await ctx.db.get(f.actor);
    if(!order || !actor)throw Error('Fixture incompleta');
    await ctx.db.patch(actor._id,{operatorId:'002',name:'Ruth'});
    await ctx.db.patch(order._id,{operadorAberturaNomeSnapshot:'Ruth',clienteNomeSnapshot:'Consumidor final'});
    if(section==='delivery')await ctx.db.patch(order._id,{modalidadeAtendimento:'delivery',enderecoEntrega:{logradouro:'Rua fictícia',numero:'10',bairro:'Centro',cidade:'Cidade fictícia',uf:'RO',cep:'76900000'}});
    const key=dispatchKey({kind:'presencial',pedidoId:order._id});
    const fact={at:Date.now()-120000,actor:{operatorId:actor._id,name:'Ruth',role:actor.role}};
    const old=await ctx.db.query('orderFinancialRecords').withIndex('by_order',(q:any)=>q.eq('unit','matriz').eq('orderKey',key)).unique();
    const receipt={method:'cash',amountCents:5000,tenderCents:5000,changeCents:0,terminal:null,reference:null,fact};
    if(old)await ctx.db.patch(old._id,{receipt,version:old.version+1});
    else await ctx.db.insert('orderFinancialRecords',{unit:'matriz',order:{kind:'presencial',pedidoId:order._id},orderKey:key,version:1,state:'pending',receipt,updatedAt:fact.at});
    if(!(await ctx.db.query('businessProfiles').collect()).length)await ctx.db.insert('businessProfiles',{unit:'matriz',version:1,identity:{legalName:'Empresa fictícia Ltda',tradeName:'Alvorada · Demonstração',cnpj:'11222333000181',stateRegistration:'',address:{street:'Rua fictícia',number:'10',complement:'',neighborhood:'Centro',city:'Cidade fictícia',state:'RO',postalCode:'76900000'}},updated:fact});
  });
  const allowed=new Set(['operations/attendancePrints:enqueue','operations/attendancePrints:test','operations/printStations:configure','operations/printQueue:retry','operations/printQueue:reprint','operations/finance:change','operations/finance:receivePayments','operations/queueNotices:markViewed','chat/native:markRead']);
  return {...f,async rpc(kind:'query'|'mutation',name:string,args:any){
    if(kind==='mutation' && !allowed.has(name))return f.rpc(kind,name,args);
    const ref=makeFunctionReference(name);
    return kind==='query'?f.t.query(ref as any,args):f.t.mutation(ref as any,args);
  }};
}
