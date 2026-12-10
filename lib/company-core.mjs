import {COMPANY_CAPITAL,COMPANY_LEDGER_LIMIT,COMPANY_EXHAUSTION,RAW_COST,HOUR,DAY,TOTAL_SHARES,INDUSTRIES,JOBS,companyDay,companyAssets,companyTier,petBusiness,companyProfit7} from '../public/company-rules.mjs';
import {publicPet,petBusinessCareer} from '../public/pet-rules.mjs';
import {professionTransaction} from './profession-transactions.mjs';
import {tickListing,ensureListings} from './stock-delisting.mjs';
import {stockSession} from '../public/stock-rules.mjs';
const LAST_V124_HOUR = Date.parse('2026-12-04T19:00:00+08:00');
const LAST_V125_HOUR = Date.parse('2026-12-08T21:00:00+08:00');
const STRIKE_REASON = '員工過勞罷工，公司已停工。請為罷工寵物支付恢復費。';

export class CompanyError extends Error{constructor(m,status=409){super(m);this.status=status;}}
export const companyRow=r=>r?{...r,data:typeof r.data==='string'?JSON.parse(r.data):r.data}:null;
export const readCompany=async(db,id)=>companyRow(await db.prepare('SELECT * FROM companies WHERE id=?').bind(id).first());
export const initialCompany=now=>({rulesVersion:126,cash:COMPANY_CAPITAL,capital:COMPANY_CAPITAL,raw:0,goods:0,escrowGoods:0,stockTarget:0,equipment:1,equipmentCost:0,product:1,staff:{},orders:[],supplies:{},paused:false,cursor:Math.floor(now/300000)*300000,days:[],completed:0,qualifiedProfit:0,retained:0,dividends:0,bookProfit:0,listedAt:0,primary:0,quote:0,history:[],news:[],lastTrade:null,founderSales:{},stopReason:'請派任生產、業務、財務寵物，採購原料並接取訂單。'});
export function validateCompany(d){for(const key of ['cash','capital','raw','goods','equipmentCost','completed','qualifiedProfit','retained','dividends','bookProfit'])if(!Number.isSafeInteger(d[key])||(['cash','raw','goods'].includes(key)&&d[key]<0)||Math.abs(d[key])>COMPANY_LEDGER_LIMIT)throw new CompanyError('公司金額超過可精確計算範圍。');}
export async function commitCompany({db,company,player,input,now,condition='1',params=[],changes=[],message,kind=input.action,amount=0}){
 validateCompany(company.data);
 return professionTransaction({database:db,player,input,now,InputError:CompanyError,condition:`p.is_gm=0 AND EXISTS(SELECT 1 FROM companies WHERE id=? AND revision=?) AND (${condition})`,params:[company.id,company.revision,...params],changes:[
  ['UPDATE companies SET data=?,status=?,revision=revision+1 WHERE id=? AND {gate}',JSON.stringify(company.data),company.status,company.id],...changes,
  ['INSERT INTO company_ledger(company_id,event,kind,amount,message,created_at) SELECT ?,?,?,?,?,? WHERE {gate}',company.id,input.id,kind,amount,message,now]
 ],result:{message}});
}
export function financialDay(d,t){const day=companyDay(t);let row=d.days.find(x=>x.day===day);if(!row){row={day,revenue:0,expense:0,qualified:0,orders:0};d.days.push(row);d.days=d.days.slice(-90);}return row;}
// Working time and settlement both advance on the world's hourly clock.
function firstOrderTick(order) {
  return Math.ceil(order.createdAt / HOUR) * HOUR + HOUR;
}

function operatingVersion(data, tick) {
  if (data.rulesVersion >= 126 || tick > LAST_V125_HOUR) return 126;
  if (data.rulesVersion === 125 || tick > LAST_V124_HOUR) return 125;
  return 124;
}

function eligibleOrders(orders, tick, version) {
  if (version === 124) return orders.slice();
  const eligible = [];
  const limit = version === 125 ? 1 : 5;
  for (const order of orders) {
    if (eligible.length >= limit || tick < firstOrderTick(order)) break;
    eligible.push(order);
  }
  return eligible;
}

export async function companyStrikers(database, company) {
  const assigned = new Set(Object.values(company.data.staff));
  const { results } = await database.prepare(
    `SELECT id FROM pet_companions WHERE player_id = ? AND company_job = ?
     AND consumed_at = 0 AND dead = 0 AND json_extract(business_career, '$.fatigue') >= ?`
  ).bind(company.owner, company.id, COMPANY_EXHAUSTION).all();
  return results.filter(pet => assigned.has(pet.id)).map(pet => pet.id);
}

// NPC orders settle whole units. Never book a partial unit or throw away payment
// when an owner has filled the company's cash account since accepting a contract.
function deliverableAtPrice(data, price) {
  if (!Number.isSafeInteger(price) || price <= 0) return 0;
  const cashUnits = Math.floor((COMPANY_LEDGER_LIMIT - data.cash) / price);
  const margin = price - RAW_COST;
  if (margin <= 0) return cashUnits; // Historic NPC contracts all have positive margins.
  const highestProfit = Math.max(data.retained, data.qualifiedProfit, data.bookProfit);
  return Math.min(cashUnits, Math.floor((COMPANY_LEDGER_LIMIT - highestProfit) / margin));
}
const ledgerWait = '公司帳務可入帳額度不足，剩餘訂單將保留。可先安排採購、研發或分紅。';

function simulateHour(c,pets,t){
 const d=c.data,day=financialDay(d,t),staff=Object.entries(d.staff).map(([role,id])=>{const pet=pets.find(p=>p.id===id);return pet?{role,pet,stats:petBusiness(publicPet(pet),pet.career)}:null;}).filter(Boolean);
 const skill=role=>{const p=staff.find(p=>p.role===role);return p?JOBS.find(j=>j.id===role).attrs.reduce((n,a)=>n+p.stats.abilities[a],0)/2*(.5+publicPet(p.pet).loyalty/200)*(1-p.stats.fatigue/200):0;};
 const expenseRoom = COMPANY_LEDGER_LIMIT + Math.min(d.retained, d.qualifiedProfit, d.bookProfit);
 const maintenance=Math.min(d.cash,expenseRoom,1000*d.equipment);d.cash-=maintenance;day.expense+=maintenance;day.qualified-=maintenance;d.retained-=maintenance;d.qualifiedProfit-=maintenance;d.bookProfit-=maintenance;
 // Old saves may have multiple unclaimed days. Settle earned hours under the
 // original rules, then switch once as the same durable cursor crosses release.
 const version = operatingVersion(d, t);
 const legacy = version === 124;
 if (!legacy) d.rulesVersion = version;
 const deliveryQueue = eligibleOrders(d.orders, t, version);
 const orderUnits = deliveryQueue.reduce((units, order) => units + order.remaining, 0);
 const outstanding = orderUnits + d.stockTarget;
 const canProduce = d.raw > 0 && outstanding > d.goods;
 const canDeliver = orderUnits > 0 && d.goods > 0;
 const hasTeam = ['production', 'sales', 'finance'].every(role => staff.some(p => p.role === role));
 const onStrike = staff.some(p => p.stats.fatigue >= COMPANY_EXHAUSTION);
 if (d.paused || !hasTeam || onStrike || (!canProduce && !canDeliver)) {
  for (const worker of staff) {
   if (legacy || worker.stats.fatigue < COMPANY_EXHAUSTION) {
    worker.pet.career.fatigue = Math.max(0, worker.stats.fatigue - 12);
   }
  }
  if (onStrike) d.stopReason = legacy ? '員工疲勞，正在輪休。' : STRIKE_REASON;
  else if (d.paused) d.stopReason = '已暫停，員工休息中。';
  else if (!hasTeam) d.stopReason = '請補齊生產、業務與財務職位。';
  else if (d.orders.length && !deliveryQueue.length && !canProduce) d.stopReason = '首筆訂單等待滿一小時後結算。';
  else d.stopReason = outstanding > d.goods ? '原料不足，暫停生產。' : '等待訂單。';
  return;
 }
 if (deliveryQueue.length && deliverableAtPrice(d, deliveryQueue[0].price) < 1) {
  d.stopReason = ledgerWait;
  return;
 }
 const boosts=Object.values(d.supplies).filter(n=>n>0).length,capacity=Math.floor((5+skill('production')/8+skill('manager')/20)*d.equipment*(1+boosts*.05));
 const produce=Math.min(d.raw,Math.max(0,outstanding-d.goods),capacity),wages=staff.length*Math.max(500,2000-Math.floor(skill('finance')*5));
 if(d.cash<wages){d.stopReason='營運資金不足，暫停生產。';for(const p of staff)p.pet.career.fatigue=Math.max(0,(p.pet.career.fatigue||0)-12);return;}
 if (wages + boosts * RAW_COST > expenseRoom - maintenance) {
  d.stopReason = '公司營運費用已達帳務可記錄範圍，暫停生產。';
  return;
 }
 d.cash-=wages;d.raw-=produce;d.goods+=produce;day.expense+=wages;day.qualified-=wages;d.retained-=wages;d.qualifiedProfit-=wages;d.bookProfit-=wages;
 for(const p of staff){p.pet.career.hours??={};p.pet.career.hours[p.role]=(p.pet.career.hours[p.role]||0)+1;p.pet.career.fatigue=Math.min(100,(p.pet.career.fatigue||0)+(d.supplies.bio>0?2:4));}
 for(const key of Object.keys(d.supplies))if(d.supplies[key]>0){d.supplies[key]--;day.expense+=RAW_COST;day.qualified-=RAW_COST;d.retained-=RAW_COST;d.qualifiedProfit-=RAW_COST;d.bookProfit-=RAW_COST;}
 let shipped = 0, waitingForLedger = false;
 for (const order of deliveryQueue) {
  if (!d.goods) break;
  const available = Math.min(d.goods, order.remaining);
  const quantity = Math.min(available, deliverableAtPrice(d, order.price));
  waitingForLedger = quantity < available;
  if (!quantity) break;
  const revenue = quantity * order.price;
  const cost = quantity * RAW_COST;
  shipped += quantity;
  d.cash += revenue;
  d.goods -= quantity;
  order.remaining -= quantity;
  day.revenue += revenue;
  day.expense += cost;
  day.qualified += revenue - cost;
  d.retained += revenue - cost;
  d.qualifiedProfit += revenue - cost;
  d.bookProfit += revenue - cost;
  if (order.remaining === 0) {
   d.orders.shift();
   d.completed++;
   day.orders++;
  }
  if (waitingForLedger) break;
 }
 d.stopReason = !legacy && staff.some(p => p.pet.career.fatigue >= COMPANY_EXHAUSTION)
  ? STRIKE_REASON : waitingForLedger ? ledgerWait : `本小時生產 ${produce} 單位，交貨 ${shipped} 單位。`;
}
async function liquidate(db,c,now){
 const d=c.data,holders=(await db.prepare('SELECT * FROM company_holdings WHERE company_id=? AND quantity>0').bind(c.id).all()).results,total=holders.reduce((n,h)=>n+h.quantity,0),pool=companyAssets(d),changes=[];let paid=0;
 const payouts=holders.map(h=>({id:h.player_id,amount:Number(BigInt(pool)*BigInt(h.quantity)/BigInt(total))}));paid=payouts.reduce((n,h)=>n+h.amount,0);
 const encoded=JSON.stringify(payouts);
 changes.push([`UPDATE players SET score=score+COALESCE((SELECT json_extract(value,'$.amount') FROM json_each(?) WHERE json_extract(value,'$.id')=players.id),0) WHERE id IN (SELECT json_extract(value,'$.id') FROM json_each(?)) AND {gate}`,encoded,encoded],
 ["UPDATE company_holdings SET realized=realized+COALESCE((SELECT json_extract(value,'$.amount') FROM json_each(?) WHERE json_extract(value,'$.id')=player_id),0)-cost,cost=0,quantity=0,reserved=0 WHERE company_id=? AND {gate}",encoded,c.id],
 ["INSERT INTO pet_battle_notices(recipient,actor,event,message,created) SELECT json_extract(value,'$.id'),'company',?,?||json_extract(value,'$.amount')||' Token。',? FROM json_each(?) WHERE {gate} ON CONFLICT DO NOTHING",'company-close:'+c.id,c.name+' 下市清算，依剩餘資產分配 ',now,encoded]);

 d.cash=pool-paid;d.raw=0;d.goods=0;d.escrowGoods=0;d.supplies={};d.equipmentCost=0;d.staff={};d.orders=[];d.closedAt=now;c.status='closed';
 changes.push(["UPDATE pet_companions SET company_job='' WHERE company_job=? AND {gate}",c.id],["UPDATE company_offers SET status='cancelled' WHERE company_id=? AND status='open' AND {gate}",c.id]);
 // Any unsettled goods offers are also company assets at conservative raw cost.
 await commitCompany({db,company:c,player:{id:c.owner},input:{id:'company-close:'+c.id,action:'company-close'},now,condition:"NOT EXISTS(SELECT 1 FROM players p2 JOIN company_holdings h ON h.player_id=p2.id WHERE h.company_id=? AND p2.score+?>?)",params:[c.id,pool,Number.MAX_SAFE_INTEGER],changes,message:`公司下市清算，分配 ${paid} Token。`,amount:-paid});
}
export async function settleCompany(db,id,now=Date.now()){
 for(let retry=0;retry<3;retry++){
  const c=await readCompany(db,id);if(!c||c.status==='closed')return c;const d=c.data;if(d.listing?.state==='delisted'){await liquidate(db,c,now);return readCompany(db,id);}const end=Math.floor(now/300000)*300000;if(d.cursor>=end)return c;
  const rows=(await db.prepare('SELECT * FROM pet_companions WHERE player_id=? AND company_job=? AND consumed_at=0 AND dead=0').bind(c.owner,c.id).all()).results;for(const p of rows)p.career=petBusinessCareer(p);
  const limit=Math.min(end,d.cursor+7*DAY),changes=[],transitions=[],startCash=d.cash,startCursor=d.cursor;
  for(let t=d.cursor+300000;t<=limit;t+=300000){
   if(t%HOUR===0)simulateHour(c,rows,t);
   if(c.status==='listed'&&stockSession(t).open){
    const fundamental=Math.max(1,companyAssets(d)/Math.max(1,TOTAL_SHARES-d.primary)),profitBoost=Math.max(-.2,Math.min(.2,companyProfit7(d,t)/Math.max(1,companyAssets(d))));
    const recent=d.lastTrade&&t-d.lastTrade.at<DAY?Math.max(fundamental*.8,Math.min(fundamental*1.2,d.lastTrade.price)):fundamental;
    d.quote=Math.max(1,Math.round(fundamental*(1+profitBoost)*.8+recent*.2));d.history.push({t,p:d.quote});d.history=d.history.slice(-72);
    const stock={symbol:c.name,price:d.quote,marginPrice:d.quote,healthPrice:fundamental,listing:d.listing};const market={stocks:[stock],news:d.news};const transition=tickListing(market,stock,t);if(transition)transitions.push(transition);d.listing=stock.listing;d.news=market.news;
    if(d.listing.state==='delisted'){d.cursor=t;break;}
   }
   d.cursor=t;
  }
  validateCompany(d);
  const old=c.revision;
  await db.batch([
   ...(transitions.length?[db.prepare(`INSERT INTO pet_battle_notices(recipient,actor,event,message,created)
    SELECT p.id,'company',json_extract(e.value,'$.id'),json_extract(e.value,'$.text'),json_extract(e.value,'$.t') FROM players p,json_each(?) e
    WHERE EXISTS(SELECT 1 FROM companies WHERE id=? AND revision=?) AND (p.id=? OR EXISTS(SELECT 1 FROM company_holdings h WHERE h.company_id=? AND h.player_id=p.id AND h.quantity>0)) ON CONFLICT DO NOTHING`).bind(JSON.stringify(transitions),c.id,old,c.owner,c.id)]:[]),
   ...(d.cash!==startCash?[db.prepare("INSERT INTO company_ledger(company_id,event,kind,amount,message,created_at) SELECT ?,?,'operation',?,?,? WHERE EXISTS(SELECT 1 FROM companies WHERE id=? AND revision=?) ON CONFLICT DO NOTHING").bind(c.id,'operation:'+startCursor,d.cash-startCash,'營運結算：訂單收款、薪資與維護費。',d.cursor,c.id,old)]:[]),
   ...rows.map(p=>db.prepare("UPDATE pet_companions SET business_career=? WHERE player_id=? AND id=? AND company_job=? AND EXISTS(SELECT 1 FROM companies WHERE id=? AND revision=?)").bind(JSON.stringify(p.career),c.owner,p.id,c.id,c.id,old)),
   db.prepare('UPDATE companies SET data=?,revision=revision+1 WHERE id=? AND revision=?').bind(JSON.stringify(d),c.id,old)
  ]);
  const fresh=await readCompany(db,id);if(fresh.revision!==old+1||JSON.stringify(fresh.data)!==JSON.stringify(d))continue;
  if(fresh.data.listing?.state==='delisted'){
   try{await liquidate(db,fresh,now);}catch(e){if(e.status!==409)throw e;}return readCompany(db,id);
  }
  return fresh;
 }
 throw new CompanyError('公司正在結算，請重新整理。');
}
export async function publicCompany(db,c,viewer,now){
 if(!c)return null;const d=c.data,own=c.owner===viewer;
 const holdings=(await db.prepare('SELECT h.*,p.name FROM company_holdings h JOIN players p ON p.id=h.player_id WHERE h.company_id=? ORDER BY quantity DESC LIMIT 100').bind(c.id).all()).results;
 if(!holdings.some(h=>h.player_id===viewer)){const ownHolding=await db.prepare('SELECT h.*,p.name FROM company_holdings h JOIN players p ON p.id=h.player_id WHERE h.company_id=? AND h.player_id=?').bind(c.id,viewer).first();if(ownHolding)holdings.push(ownHolding);}
 const founder=await db.prepare('SELECT name FROM players WHERE id=?').bind(c.owner).first();
 const result={id:c.id,owner:c.owner,name:c.name,chairman:founder?.name,industry:c.industry,logo:c.logo,status:c.status,revision:c.revision,createdAt:c.created_at,own,assets:companyAssets(d),tier:companyTier(d),profit7:companyProfit7(d,now),data:own?d:{cash:d.cash,completed:d.completed,product:d.product,equipment:d.equipment,days:d.days.slice(-30),listedAt:d.listedAt,primary:d.primary,quote:d.quote,history:d.history,listing:d.listing?{state:d.listing.state,remaining:d.listing.remaining,deadline:d.listing.deadline}:null,news:d.news,dividends:d.dividends},holdings:holdings.map(h=>({playerId:h.player_id,name:h.name,quantity:h.quantity,percent:h.quantity/Math.max(1,TOTAL_SHARES-d.primary)*100,...(h.player_id===viewer?{cost:h.cost,realized:h.realized,reserved:h.reserved}:{})})),catchupPending:c.status!=='closed'&&d.cursor<Math.floor(now/300000)*300000};
 if (own) {
  result.strikingPetIds = await companyStrikers(db, c);
  let stopReason = d.stopReason;
  if (result.strikingPetIds.length) stopReason = STRIKE_REASON;
  else if (stopReason === STRIKE_REASON) {
   stopReason = d.paused ? '已暫停，員工休息中。' : '員工已完成休養，等待下一個整點結算。';
  }
  const nextTick = (Math.floor(d.cursor / HOUR) + 1) * HOUR;
  const batchDelivery = operatingVersion(d, nextTick) >= 126;
  result.data = {...d, stopReason, orders: d.orders.map((order, i) => ({
   ...order, readyAt: batchDelivery || i === 0 ? Math.max(nextTick, firstOrderTick(order)) : null
  }))};
 }
 return result;
}
