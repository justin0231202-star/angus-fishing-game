import test from 'node:test';import assert from 'node:assert/strict';
import {fixture,id,InputError} from './profession-fixture.mjs';
import {companiesApi} from '../lib/companies-api.mjs';
import {settleCompany,readCompany} from '../lib/company-core.mjs';
import {petBusiness,companyAssets,RAW_COST,DAY,HOUR} from '../public/company-rules.mjs';
import {petsApi} from '../lib/pets-api.mjs';
import {playerTrading} from '../lib/player-trading.mjs';
import {fusePets} from '../lib/pet-fusion.mjs';
const now=Date.parse('2026-11-25T10:00:00+08:00');
function setup(t){const f=fixture(t,now),a=f.player(),b=f.player();for(const p of [a,b])f.sql.prepare('UPDATE players SET score=500000000 WHERE id=?').run(p.id);const call=(p=a,input=null,time=now,query='')=>companiesApi({database:f.database,player:f.get(p),input,now:time,query:new URLSearchParams(query),publicPlayer:p=>({id:p.id,score:p.score})});const create=(p=a,name='測試公司')=>call(p,{id:id(),action:'create',name,industry:'fish',logo:'🐟'});const mutate=(p,c,action,extra={},time=now)=>call(p,{id:id(),companyId:c,action,...extra},time);const read=c=>JSON.parse(f.sql.prepare('SELECT data FROM companies WHERE id=?').get(c).data),write=(c,d)=>f.sql.prepare('UPDATE companies SET data=? WHERE id=?').run(JSON.stringify(d),c);return {...f,a,b,call,create,mutate,read,write};}
async function staff(f,c){const ids=[];for(const role of ['production','sales','finance']){const pet=id();f.sql.prepare("INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,created_at) VALUES(?,?,'fish:clownfish','{\"kind\":\"fish\",\"index\":0}',?,0,0)").run(f.a.id,pet,ids.length+1);ids.push(pet);await f.mutate(f.a,c,'assign',{role,petId:pet});}return ids;}
test('creation charges exactly once, separate capital, prevents duplicates, unauthorised operations and overdrafts',async t=>{
 const f=setup(t),input={id:id(),action:'create',name:'歐reo公司',industry:'pet',logo:'🐾'};const results=await Promise.all([f.call(f.a,input),f.call(f.a,input)]);const c=results[0].company;assert.equal(f.get(f.a).score,490000000);assert.equal(c.data.cash,8000000);assert.equal(c.owner,f.a.id);await assert.rejects(f.create(f.a));await assert.rejects(f.create(f.b,'歐reo公司'));await assert.rejects(f.mutate(f.b,c.id,'deposit',{amount:1}));
 f.sql.prepare('UPDATE players SET score=1 WHERE id=?').run(f.b.id);await assert.rejects(f.create(f.b));assert.equal(f.get(f.b).score,1);
});
test('assigned pets are recalled and protected across equip, fusion, evolution and trading; release preserves career',async t=>{
 const f=setup(t),c=(await f.create()).company.id,pet=f.pet(f.a);await f.mutate(f.a,c,'assign',{role:'production',petId:pet});assert.equal(f.sql.prepare('SELECT pet_id FROM pet_slots WHERE player_id=?').get(f.a.id).pet_id,null);
 await assert.rejects(petsApi({database:f.database,player:f.get(f.a),input:{id:id(),action:'equip',petId:pet},InputError,publicPlayer:p=>p,now}),/公司/);
 assert.throws(()=>f.sql.prepare('UPDATE pet_companions SET consumed_at=1 WHERE player_id=? AND id=?').run(f.a.id,pet),/COMPANY/);
 await assert.rejects(playerTrading({database:f.database,player:f.get(f.a),input:{id:id(),action:'list',kind:'pet',item:pet,quantity:1,price:1},InputError,publicPlayer:p=>p,now}));
 await f.mutate(f.a,c,'unassign',{role:'production'});assert.equal(f.sql.prepare('SELECT company_job FROM pet_companions WHERE player_id=? AND id=?').get(f.a.id,pet).company_job,'');
});
test('hourly offline production consumes raw and wages, completes orders once, fatigue and skills persist',async t=>{
 const f=setup(t),c=(await f.create()).company.id;await staff(f,c);await f.mutate(f.a,c,'raw',{quantity:100});await f.mutate(f.a,c,'order');const before=f.read(c).cash;
 await Promise.all([f.call(f.a,null,now+8*HOUR),f.call(f.a,null,now+8*HOUR)]);const d=f.read(c);assert(d.cash>before);assert(d.raw<100);assert.equal(d.completed,1);const cash=d.cash;await f.call(f.a,null,now+8*HOUR);assert.equal(f.read(c).cash,cash);
 const career=JSON.parse(f.sql.prepare("SELECT business_career FROM pet_companions WHERE player_id=? AND company_job<>'' LIMIT 1").get(f.a.id).business_career);assert(Object.values(career.hours).some(n=>n>0));assert(career.fatigue>=0&&career.fatigue<=100);
});
test('five pending orders and IPO eligibility are enforced even after a founder deposit',async t=>{
 const f=setup(t),c=(await f.create()).company.id;await f.mutate(f.a,c,'deposit',{amount:150000000});await assert.rejects(f.mutate(f.a,c,'ipo'),/成立滿|獲利/);
 for(let n=0;n<5;n++)await f.mutate(f.a,c,'order');await assert.rejects(f.mutate(f.a,c,'order'),/5 筆/);assert.equal(f.read(c).orders.length,5);
 const p1=petBusiness({id:'same',level:1,stage:0}),p50=petBusiness({id:'same',level:50,stage:0});for(const k of Object.keys(p1.abilities))assert(p50.abilities[k]>p1.abilities[k]);
});
async function listed(f){const c=(await f.create()).company.id,d=f.read(c);Object.assign(d,{cash:110000000,qualifiedProfit:6000000,retained:6000000,completed:20,days:[{day:Math.floor((now+28800000)/DAY),revenue:10000000,expense:4000000,qualified:6000000,orders:20}]});f.write(c,d);f.sql.prepare('UPDATE companies SET created_at=? WHERE id=?').run(now-15*DAY,c);await f.mutate(f.a,c,'ipo');return c;}
test('IPO goes into company, fixed supply, secondary cash transfers, dividend retries and no own subscriptions',async t=>{
 const f=setup(t),c=await listed(f),before=f.read(c).cash,price=f.read(c).ipoPrice;await assert.rejects(f.mutate(f.a,c,'subscribe',{quantity:100}));
 const sub={id:id(),action:'subscribe',companyId:c,quantity:100};await Promise.all([f.call(f.b,sub),f.call(f.b,sub)]);assert.equal(f.read(c).cash,before+100*price);assert.equal(f.read(c).primary,299900);assert.equal(f.sql.prepare('SELECT SUM(quantity) q FROM company_holdings WHERE company_id=?').get(c).q+f.read(c).primary,1000000);
 await assert.rejects(f.mutate(f.a,c,'offer-shares',{quantity:1,price}),/7 天/);
 const offer={id:id(),action:'offer-shares',companyId:c,quantity:10,price};await f.call(f.b,offer);const cashB=f.get(f.b).score;await f.mutate(f.a,c,'buy-offer',{offerId:offer.id});assert.equal(f.get(f.b).score,cashB+price*10);
 const div={id:id(),action:'dividend',companyId:c,amount:100000};const old=f.get(f.b).score;await Promise.all([f.call(f.a,div),f.call(f.a,div)]);assert(f.get(f.b).score>old);assert(f.read(c).dividends<=100000);
});
test('company goods trade transfers corporate cash; unsupported prices cannot create eligible profit',async t=>{
 const f=setup(t),a=(await f.create()).company.id,b=(await f.create(f.b,'買方公司')).company.id;const d=f.read(a);d.goods=10;f.write(a,d);
 const offer={id:id(),action:'offer-goods',companyId:a,quantity:5,price:10000};await f.call(f.a,offer);const aa=f.read(a).cash,bb=f.read(b).cash;const buy={id:id(),action:'buy-offer',companyId:a,offerId:offer.id};await Promise.all([f.call(f.b,buy),f.call(f.b,buy)]);assert.equal(f.read(a).cash,aa+50000);assert.equal(f.read(b).cash,bb-50000);assert.equal(f.read(a).qualifiedProfit,0);assert.equal(f.read(b).supplies.fish,5);assert.equal(f.read(a).escrowGoods,0);
});
test('delisting distributes only actual assets, cancels offers and unlocks pets, cannot repeat payout',async t=>{
 const f=setup(t),c=await listed(f);await f.mutate(f.b,c,'subscribe',{quantity:100});const pet=f.pet(f.a);await f.mutate(f.a,c,'assign',{role:'production',petId:pet});const d=f.read(c);d.cash=1000;d.raw=2;d.goods=1;d.listing.state='delisted';f.write(c,d);const pool=companyAssets(d),before=f.get(f.a).score+f.get(f.b).score;
 await f.call();const after=f.get(f.a).score+f.get(f.b).score;assert(after-before<=pool);assert(after-before>=pool-2);assert.equal(f.sql.prepare('SELECT status FROM companies WHERE id=?').get(c).status,'closed');assert.equal(f.sql.prepare('SELECT company_job FROM pet_companions WHERE player_id=? AND id=?').get(f.a.id,pet).company_job,'');await f.call();assert.equal(f.get(f.a).score+f.get(f.b).score,after);
});
test('simultaneous deposits cannot overspend wallet or duplicate corporate capital',async t=>{
 const f=setup(t),c=(await f.create()).company.id;f.sql.prepare('UPDATE players SET score=1000000 WHERE id=?').run(f.a.id);
 const results=await Promise.allSettled([f.mutate(f.a,c,'deposit',{amount:800000}),f.mutate(f.a,c,'deposit',{amount:800000})]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(f.get(f.a).score,200000);assert.equal(f.read(c).cash,8800000);
});
test('legacy demand is carried into a shared sector supply that refills hourly, without a company daily cutoff', async t => {
 const f = setup(t);
 const first = (await f.create()).company.id;
 const other = (await f.create(f.b, '同業公司')).company.id;
 const day = Math.floor((now + 28800000) / DAY);
 f.sql.prepare('INSERT INTO company_demand VALUES(?,?,?)').run(day, 'fish', 4950);
 const previous = f.read(first);
 previous.accepted = { day, count: 12 };
 f.write(first, previous);
 const order = { id: id(), companyId: first, action: 'order' };
 await f.call(f.a, order);
 await f.call(f.a, order);
 assert.equal(f.read(first).orders.length, 1);
 await assert.rejects(f.mutate(f.b, other, 'order', {}, now + HOUR - 1));
 assert.equal(f.read(other).orders.length, 0);
 // A single hourly refill allows four more 50-unit orders across both companies.
 for (let i = 0; i < 4; i++) await f.mutate(f.b, other, 'order', {}, now + HOUR);
 await assert.rejects(f.mutate(f.a, first, 'order', {}, now + HOUR));
 assert.equal(f.read(other).orders.length, 4);
 await f.mutate(f.a, first, 'order', {}, now + 2 * HOUR);
 assert.equal(f.read(first).orders.length, 2);
});
test('no raw, paused or insufficient company funds cannot manufacture revenue; bounded long catchup stays resumable',async t=>{
 const f=setup(t),c=(await f.create()).company.id;await staff(f,c);await f.mutate(f.a,c,'order');const before=f.read(c).cash;await f.call(f.a,null,now+HOUR);assert.equal(f.read(c).cash,before-1000);assert.equal(f.read(c).completed,0);
 let d=f.read(c);d.cash=0;d.raw=100;f.write(c,d);await f.call(f.a,null,now+2*HOUR);assert.equal(f.read(c).cash,0);assert.equal(f.read(c).raw,100);
 const late=await f.call(f.a,null,now+30*DAY);assert(late.company.catchupPending);const previous=f.read(c).cursor;await f.call(f.a,null,now+30*DAY);assert(f.read(c).cursor>previous);assert.equal(f.read(c).cash,0);
});
test('share sale escrow cannot oversell, cancelled offer restores availability, founder daily cap remains',async t=>{
 const f=setup(t),c=await listed(f),price=f.read(c).ipoPrice;await f.mutate(f.b,c,'subscribe',{quantity:100});const offer={id:id(),companyId:c,action:'offer-shares',quantity:100,price};await f.call(f.b,offer);await assert.rejects(f.mutate(f.b,c,'offer-shares',{quantity:1,price}));await f.mutate(f.b,c,'cancel-offer',{offerId:offer.id});assert.equal(f.sql.prepare('SELECT reserved FROM company_holdings WHERE company_id=? AND player_id=?').get(c,f.b.id).reserved,0);
 const d=f.read(c);d.listedAt=now-8*DAY;f.write(c,d);await f.mutate(f.a,c,'offer-shares',{quantity:50000,price});await assert.rejects(f.mutate(f.a,c,'offer-shares',{quantity:1,price}),/每日/);
});
test('assigned pets retain business seed and work history across ordinary trading',async t=>{
 const f=setup(t),c=(await f.create()).company.id,pet=f.pet(f.a);f.sql.prepare("INSERT INTO aquarium_captures(player_id,target_key,target,count,realm,first_at,last_at) VALUES(?,'fish:clownfish','{\"kind\":\"fish\",\"index\":0}',1,'sunny',0,0)").run(f.a.id);f.sql.prepare('UPDATE pet_companions SET business_career=? WHERE player_id=? AND id=?').run(JSON.stringify({seed:'persisted-commercial-seed',hours:{finance:48},fatigue:20}),f.a.id,pet);
 const listing={id:id(),action:'list',kind:'pet',item:pet,quantity:1,price:100};await playerTrading({database:f.database,player:f.get(f.a),input:listing,InputError,publicPlayer:p=>p,now});await playerTrading({database:f.database,player:f.get(f.b),input:{id:id(),action:'buy',offerId:listing.id},InputError,publicPlayer:p=>p,now});const career=JSON.parse(f.sql.prepare('SELECT business_career FROM pet_companions WHERE player_id=?').get(f.b.id).business_career);assert.equal(career.seed,'persisted-commercial-seed');assert.equal(career.hours.finance,48);
});
test('research and procurement costs reduce eligible profit; dividends cannot spend investor principal',async t=>{
 const f=setup(t),c=(await f.create()).company.id;await f.mutate(f.a,c,'deposit',{amount:100000000});await assert.rejects(f.mutate(f.a,c,'dividend',{amount:1}),/利潤/);await f.mutate(f.a,c,'raw',{quantity:10});assert(f.read(c).qualifiedProfit<0);assert(f.read(c).days[0].qualified<0);
});

test('finished inventory ships at the accepted NPC price after raw runs out, once on the next operating hour', async t => {
  const f = setup(t);
  const c = (await f.create()).company.id;
  await staff(f, c);
  await f.mutate(f.a, c, 'raw', { quantity: 2 });
  await f.mutate(f.a, c, 'stock-target', { quantity: 2 });
  await f.call(f.a, null, now + HOUR);
  assert.equal(f.read(c).goods, 2);
  assert.equal(f.read(c).raw, 0);

  await f.mutate(f.a, c, 'order', {}, now + HOUR);
  await f.mutate(f.a, c, 'pause', {}, now + HOUR);
  await f.call(f.a, null, now + 2 * HOUR);
  assert.equal(f.read(c).goods, 2);
  await f.mutate(f.a, c, 'pause', {}, now + 2 * HOUR);
  const before = f.read(c);
  const order = before.orders[0];
  const delivery = now + 3 * HOUR;
  await Promise.all([f.call(f.a, null, delivery), f.call(f.a, null, delivery)]);

  const after = f.read(c);
  const revenue = 2 * order.price;
  assert.equal(after.raw, 0);
  assert.equal(after.goods, 0);
  assert.equal(after.orders[0].remaining, order.remaining - 2);
  assert.equal(after.days.at(-1).revenue - before.days.at(-1).revenue, revenue);
  const expenses = after.days.at(-1).expense - before.days.at(-1).expense;
  assert.equal(after.qualifiedProfit - before.qualifiedProfit, revenue - expenses);
  assert.equal(after.cash - before.cash, revenue - expenses + 2 * RAW_COST);
  await f.call(f.a, null, delivery);
  assert.deepEqual(f.read(c), after);
});

test('five stocked orders can settle in one hour exactly once, with one payroll, supply and fatigue charge', async t => {
 const f = setup(t);
 const c = (await f.create()).company.id;
 const [production] = await staff(f, c);
 const initial = f.read(c);
 initial.goods = 500;
 initial.supplies.bio = 1;
 f.write(c, initial);
 const acceptedAt = now + 50 * 60_000;
 for (let i = 0; i < 5; i++) await f.mutate(f.a, c, 'order', {}, acceptedAt);
 const orders = (await f.call(f.a, null, acceptedAt)).company.data.orders;
 assert(orders.every(order => order.readyAt === now + 2 * HOUR));
 const readCareer = () => JSON.parse(f.sql.prepare('SELECT business_career FROM pet_companions WHERE id=?').get(production).business_career);
 await f.call(f.a, null, now + HOUR);
 const before = f.read(c);
 assert.equal(before.goods, 500);
 assert.equal(before.completed, 0);
 const end = now + 2 * HOUR;
 await Promise.all([f.call(f.a, null, end), f.call(f.a, null, end)]);
 const state = f.read(c);
 assert.equal(state.completed, 5);
 assert.equal(state.days.at(-1).orders, 5);
 assert.deepEqual(state.orders, []);
 const delivered = orders.reduce((sum, order) => sum + order.quantity, 0);
 assert.equal(state.goods, before.goods - delivered);
 const revenue = orders.reduce((sum, order) => sum + order.quantity * order.price, 0);
 assert.equal(state.days.at(-1).revenue, revenue);
 const payroll = revenue + before.cash - state.cash - 1000;
 assert(payroll >= 3 * 500 && payroll <= 3 * 2000);
 assert.equal(state.supplies.bio, 0);
 assert.equal(readCareer().hours.production, 1);
 assert.equal(readCareer().fatigue, 2);
 await f.call(f.a, null, end);
 assert.deepEqual(f.read(c), state);
 assert.equal(readCareer().fatigue, 2);
});

test('each order must mature independently, partial inventory and a single production budget are shared FIFO', async t => {
 const f = setup(t);
 const c = (await f.create()).company.id;
 await staff(f, c);
 const initial = f.read(c);
 initial.goods = 500;
 f.write(c, initial);
 for (let i = 0; i < 3; i++) await f.mutate(f.a, c, 'order');
 for (let i = 0; i < 2; i++) await f.mutate(f.a, c, 'order', {}, now + 60_000);
 const original = f.read(c).orders;
 const first = (await f.call(f.a, null, now + HOUR)).company.data;
 assert.equal(first.completed, 3);
 assert.deepEqual(first.orders.map(o => [o.id, o.remaining, o.readyAt]),
  original.slice(3).map(o => [o.id, o.quantity, now + 2 * HOUR]));
 const stock = f.read(c);
 stock.goods = original[3].quantity;
 stock.raw = 200;
 f.write(c, stock);
 await f.call(f.a, null, now + 2 * HOUR);
 const after = f.read(c);
 const produced = stock.raw - after.raw;
 // Fresh Lv1 workers and base equipment produce between 5 and 14 units hourly.
 assert(produced >= 5 && produced <= 14);
 assert.equal(after.goods, 0);
 assert.equal(after.completed, 4);
 assert.deepEqual(after.orders.map(o => [o.id, o.remaining]), [[original[4].id, original[4].quantity - produced]]);
 const revenue = original[3].quantity * original[3].price + produced * original[4].price;
 assert.equal(after.days.at(-1).revenue - first.days.at(-1).revenue, revenue);
});

test('offline v125 companies keep single-order ticks through the Dec 8 cutoff then use batch delivery', async t => {
 const f = setup(t);
 const c = (await f.create()).company.id;
 await staff(f, c);
 const endOfV125 = Date.parse('2026-12-08T21:00:00+08:00');
 for (let i = 0; i < 5; i++) await f.mutate(f.a, c, 'order');
 const d = f.read(c);
 d.goods = 1000;
 d.rulesVersion = 125;
 d.cursor = endOfV125 - HOUR;
 f.write(c, d);
 const last = (await f.call(f.a, null, endOfV125)).company.data;
 assert.equal(last.completed, 1);
 assert.equal(last.rulesVersion, 125);
 assert.equal(last.orders.length, 4);
 const after = (await f.call(f.a, null, endOfV125 + HOUR)).company.data;
 assert.equal(after.rulesVersion, 126);
 assert.equal(after.completed, 5);
 assert.equal(after.days.at(-1).revenue, d.orders.reduce((sum, o) => sum + o.quantity * o.price, 0));
 assert.deepEqual((await f.call(f.a, null, endOfV125 + HOUR)).company.data, after);
});

test('crossing exhaustion starts a company-wide strike until the owner pays once for each exhausted worker', async t => {
 const f = setup(t);
 const c = (await f.create()).company.id;
 const [production, sales, finance] = await staff(f, c);
 const readCareer = pet => JSON.parse(f.sql.prepare('SELECT business_career FROM pet_companions WHERE id=?').get(pet).business_career);
 await f.mutate(f.a, c, 'raw', {quantity: 100});
 const stocked = f.read(c);
 stocked.goods = 500;
 f.write(c, stocked);
 await f.mutate(f.a, c, 'order');
 await f.mutate(f.a, c, 'order', {}, now + 60_000);
 for (const pet of [production, sales]) {
  f.sql.prepare("UPDATE pet_companions SET business_career=json_set(business_career,'$.fatigue',76) WHERE id=?").run(pet);
 }
 const firstHour = await f.call(f.a, null, now + HOUR);
 assert.deepEqual(new Set(firstHour.company.strikingPetIds), new Set([production, sales]));
 const stopped = f.read(c);
 assert.equal(stopped.completed, 1);
 assert.equal(readCareer(production).fatigue, 80);
 assert.equal(readCareer(sales).fatigue, 80);
 assert.equal(readCareer(finance).fatigue, 4);
 const later = now + 5 * HOUR;
 await f.call(f.a, null, later);
 const waiting = f.read(c);
 assert.deepEqual(waiting.orders, stopped.orders);
 assert.equal(waiting.raw, stopped.raw);
 assert.equal(waiting.goods, stopped.goods);
 assert.equal(waiting.days.at(-1).revenue, stopped.days.at(-1).revenue);
 assert.equal(readCareer(production).fatigue, 80);
 await assert.rejects(f.mutate(f.a, c, 'order', {}, later));
 await assert.rejects(f.mutate(f.a, c, 'unassign', {role:'production'}, later));
 const firstRecovery = await f.mutate(f.a, c, 'recover', {petId:production, expectedFatigue:80}, later);
 assert.deepEqual(firstRecovery.company.strikingPetIds, [sales]);
 assert.equal(readCareer(production).fatigue,0);
 await assert.rejects(f.mutate(f.a,c,'order',{},later));
 await f.call(f.a,null,later+HOUR);
 assert.equal(f.read(c).completed,1);
 const lastRecovery = await f.mutate(f.a,c,'recover',{petId:sales,expectedFatigue:80},later+HOUR);
 assert.deepEqual(lastRecovery.company.strikingPetIds, []);
 await f.mutate(f.a,c,'order',{},later+HOUR);
 await f.call(f.a,null,later+2*HOUR);
 assert.equal(f.read(c).completed,3);
 assert.equal(readCareer(sales).fatigue,4);
});
