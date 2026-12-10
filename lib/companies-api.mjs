import {COMPANY_COST,COMPANY_EXHAUSTION,RECOVERY_COST_PER_POINT,RAW_COST,HOUR,DAY,TOTAL_SHARES,INDUSTRIES,JOBS,companyOrderUnitPrice,companyResearchQuote,companyDay,companyAssets,companyTier,petBusiness,ipoRequirements} from '../public/company-rules.mjs';
import {publicPet} from '../public/pet-rules.mjs';
import {ensurePetCollection} from './pets-api.mjs';
import {professionTransaction} from './profession-transactions.mjs';
import {companyStrikers,initialCompany,readCompany,settleCompany,publicCompany,commitCompany,financialDay,CompanyError} from './company-core.mjs';
import {companyExchange} from './company-exchange.mjs';
const int=(n,max=1000000000000)=>Number.isSafeInteger(n)&&n>0&&n<=max;
const clean=x=>typeof x==='string'?x.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g,'').trim().replace(/\s+/g,' '):'';
export async function companiesApi({database:db,player,input=null,query=new URLSearchParams(),publicPlayer,now=Date.now()}){
 const stmt=(q,...a)=>db.prepare(q).bind(...a);let outcome=null;
 let mine=await stmt('SELECT id FROM companies WHERE owner=?',player.id).first();
 if(input){
  if(player.is_gm)throw new CompanyError('GM 不參與公司經營與股權交易。',403);
  if(!/^[a-f0-9-]{36}$/.test(input.id||''))throw new CompanyError('操作編號不正確。',400);
  const previous=await stmt('SELECT payload,result FROM profession_actions WHERE player_id=? AND id=? AND applied=1',player.id,input.id).first();
  if(previous){if(previous.payload!==JSON.stringify(input))throw new CompanyError('請重試原本的公司操作。');outcome=JSON.parse(previous.result);}
  else if(input.action==='create'){
   const name=clean(input.name),industry=INDUSTRIES.find(i=>i.id===input.industry),logo=INDUSTRIES.find(i=>i.icon===input.logo)?.icon||industry?.icon;
   if(name.length<2||name.length>24||!industry)throw new CompanyError('公司名稱需為 2～24 字，並選擇產業。',400);
   if(mine||await stmt('SELECT id FROM companies WHERE name=?',name).first())throw new CompanyError('每位玩家限創辦一家公司，公司名稱不可重複。');
   outcome=await professionTransaction({database:db,player,input,now,InputError:CompanyError,condition:'p.is_gm=0 AND p.score>=? AND NOT EXISTS(SELECT 1 FROM companies WHERE owner=p.id OR name=?)',params:[COMPANY_COST,name],changes:[
    ['UPDATE players SET score=score-? WHERE id=? AND {gate}',COMPANY_COST,player.id],
    ["INSERT INTO companies(id,owner,name,industry,logo,status,created_at,data) SELECT ?,?,?,?,?,'private',?,? WHERE {gate}",input.id,player.id,name,industry.id,logo,now,JSON.stringify(initialCompany(now))],
    ["INSERT INTO company_ledger SELECT ?,?,'create',8000000,?,? WHERE {gate}",input.id,input.id,'創業：200 萬成立費、800 萬營運資金。',now]
   ],result:{message:`${name} 成立！董事長為 ${player.name}，公司營運資金 800 萬 Token。`}});mine={id:input.id};
  }else{
   const companyId=input.companyId||mine?.id,c=companyId?await settleCompany(db,companyId,now):null;
   if(!c)throw new CompanyError('請先建立或選擇公司。',404);
   if(c.status==='closed'||c.data.listing?.state==='delisted')throw new CompanyError('公司已停止營運或正在清算。');
   if(c.data.cursor<Math.floor(now/300000)*300000)throw new CompanyError('正在補算離線營運，請重新整理後操作。');
   const d=c.data,own=c.owner===player.id;
   if(['subscribe','offer-shares','offer-goods','buy-offer','cancel-offer','dividend'].includes(input.action))outcome=await companyExchange({db,c,player,input,now});
   else{
    if(!own)throw new CompanyError('只有董事長可管理這家公司。',403);
    if (['order', 'research'].includes(input.action) && (await companyStrikers(db, c)).length) {
     throw new CompanyError('員工過勞罷工，請先為罷工寵物支付休養費。');
    }
    let changes=[],condition='1',params=[],message='',amount=0;
    switch(input.action){
     case 'deposit':{
      if(!int(input.amount))throw new CompanyError('請輸入正整數注資金額。',400);d.cash+=input.amount;d.capital+=input.amount;condition='p.score>=?';params=[input.amount];changes.push(['UPDATE players SET score=score-? WHERE id=? AND {gate}',input.amount,player.id]);message=`董事長注資 ${input.amount} Token；注資不計營業獲利。`;amount=input.amount;break;
     }
     case 'assign':{
      const job=JOBS.find(j=>j.id===input.role);if(!job||job.tier>companyTier(d))throw new CompanyError('此職位尚未解鎖。');if(d.staff[job.id])throw new CompanyError('請先解除目前任職者。');
      const pet=await stmt("SELECT * FROM pet_companions WHERE player_id=? AND id=? AND consumed_at=0 AND dead=0 AND company_job=''",player.id,input.petId||'').first();if(!pet||!publicPet(pet))throw new CompanyError('請選擇自己的存活、未任職寵物。');
      d.staff[job.id]=pet.id;condition="EXISTS(SELECT 1 FROM pet_companions WHERE player_id=p.id AND id=? AND consumed_at=0 AND dead=0 AND company_job='' AND xp=? AND stage=? AND wounds=?)";params=[pet.id,pet.xp,pet.stage,pet.wounds];
      changes.push(['UPDATE pet_slots SET pet_id=NULL WHERE player_id=? AND pet_id=? AND {gate}',player.id,pet.id],['UPDATE pet_companions SET company_job=? WHERE player_id=? AND id=? AND {gate}',c.id,player.id,pet.id]);message=`已派任 ${publicPet(pet).name} 擔任${job.name}，並召回出海狀態。`;break;
     }
     case 'recover': {
      const petId = input.petId;
      if (typeof petId !== 'string' || !Object.values(d.staff).includes(petId)) {
       throw new CompanyError('請選擇目前任職於這家公司的寵物。');
      }
      const pet = await stmt(`SELECT * FROM pet_companions WHERE player_id=? AND id=?
        AND company_job=? AND consumed_at=0 AND dead=0`, player.id, petId, c.id).first();
      if (!pet) throw new CompanyError('這隻寵物已不在職。');
      const fatigue = JSON.parse(pet.business_career).fatigue ?? 0;
      if (!Number.isSafeInteger(fatigue) || fatigue < 1 || fatigue > 100) {
       throw new CompanyError('目前沒有可恢復的疲勞。');
      }
      if (input.expectedFatigue !== undefined && input.expectedFatigue !== fatigue) {
       throw new CompanyError('疲勞值已變動，請重新整理確認休養費用。');
      }
      const fee = fatigue * RECOVERY_COST_PER_POINT;
      if (d.cash < fee) throw new CompanyError('公司現金不足，請先注資後再安排休養。');

      // Confirm the employee and the quoted fatigue at commit, alongside the company revision.
      condition = `EXISTS (SELECT 1 FROM pet_companions WHERE player_id=p.id AND id=?
        AND company_job=? AND consumed_at=0 AND dead=0 AND json_extract(business_career,'$.fatigue')=?)`;
      params = [petId, c.id, fatigue];
      changes.push([`UPDATE pet_companions SET business_career=json_set(business_career,'$.fatigue',0)
        WHERE player_id=? AND id=? AND company_job=? AND {gate}`, player.id, petId, c.id]);
      const day = financialDay(d, now);
      day.expense += fee;
      day.qualified -= fee;
      d.cash -= fee;
      d.bookProfit -= fee;
      d.qualifiedProfit -= fee;
      d.retained -= fee;
      amount = -fee;
      message = `已支付 ${fee.toLocaleString('zh-TW')} Token，${publicPet(pet).name} 的疲勞已從 ${fatigue} 恢復至 0。`;
      break;
     }
     case 'unassign': {
      const petId = d.staff[input.role];
      if (!petId) throw new CompanyError('此職位沒有寵物。');
      const strikingPetSql = `SELECT 1 FROM pet_companions WHERE player_id=? AND id=? AND company_job=?
        AND consumed_at=0 AND dead=0 AND json_extract(business_career,'$.fatigue')>=?`;
      params = [player.id, petId, c.id, COMPANY_EXHAUSTION];
      if (await stmt(strikingPetSql, ...params).first()) {
       throw new CompanyError('這隻寵物正在罷工，需先付費休養才能解除派任。');
      }
      condition = `NOT EXISTS (${strikingPetSql})`;
      delete d.staff[input.role];
      changes.push(["UPDATE pet_companions SET company_job='' WHERE player_id=? AND id=? AND company_job=? AND {gate}", player.id, petId, c.id]);
      message = '已解除派任，熟練度保留，可重新帶牠出海。';
      break;
     }
     case 'pause':d.paused=!d.paused;message=d.paused?'已暫停生產，員工休息；設備維護費仍計算。':'已恢復生產。';break;
     case 'raw':{
      if(!int(input.quantity,10000))throw new CompanyError('原料數量需為 1～10,000。',400);
      const purchase=d.staff.purchase?await stmt('SELECT * FROM pet_companions WHERE player_id=? AND id=?',player.id,d.staff.purchase).first():null;
      // Discounts are charged to a fixed vendor promotion budget, not inflated asset book values.
      const ability=purchase?petBusiness(publicPet(purchase),JSON.parse(purchase.business_career)).abilities.negotiation:0,fee=input.quantity*Math.max(100,500-Math.floor(ability*4)),cost=input.quantity*RAW_COST+fee;financialDay(d,now).expense+=fee;financialDay(d,now).qualified-=fee;d.qualifiedProfit-=fee;d.retained-=fee;d.bookProfit-=fee;if(d.cash<cost)throw new CompanyError('公司資金不足。');d.cash-=cost;d.raw+=input.quantity;amount=-cost;message=`採購 ${input.quantity} 單位原料，共 ${cost} Token。`;break;
     }
     case 'order':{
      if(d.orders.length>=5)throw new CompanyError('最多同時承接 5 筆訂單。');
      const sales=d.staff.sales?await stmt('SELECT * FROM pet_companions WHERE player_id=? AND id=?',player.id,d.staff.sales).first():null;
      const ability=sales?petBusiness(publicPet(sales),JSON.parse(sales.business_career)).abilities:null,skill=ability?(ability.marketing+ability.negotiation)/2:0;
      const quantity=50+Math.floor(skill/10);
      const price=companyOrderUnitPrice(d.product);
      if (price === null) throw new CompanyError('產品單價超出帳務範圍，無法接單。');
      // A credit is 1/24 of a unit: each whole hour adds exactly 5000 credits.
      // At cutover, retain the unused portion of the old Taipei-day allocation.
      const hour = Math.floor(now / HOUR);
      const hoursPerDay = 24;
      const supplyPerDay = 5000;
      const maxCredits = supplyPerDay * hoursPerDay;
      const orderCredits = quantity * hoursPerDay;
      await stmt(`INSERT INTO company_order_supply(industry,credits,refill_hour)
       VALUES(?, MAX(0, ? - ? * COALESCE((SELECT quantity FROM company_demand WHERE day=? AND industry=?), 0)), ?)
       ON CONFLICT(industry) DO NOTHING`, c.industry, maxCredits, hoursPerDay, companyDay(now), c.industry, hour).run();

      const balance = 'MIN(?, credits + MAX(0, ? - refill_hour) * ?)';
      const refill = [maxCredits, hour, supplyPerDay];
      const available = await stmt(`SELECT ${balance} AS balance FROM company_order_supply WHERE industry=?`,
       ...refill, c.industry).first();
      if (available.balance < orderCredits) {
       throw new CompanyError('目前產業訂單量不足，每個整點都會補充，請稍後再試。');
      }
      condition = `EXISTS(SELECT 1 FROM company_order_supply WHERE industry=? AND ${balance} >= ?)`;
      params = [c.industry, ...refill, orderCredits];
      changes.push([`UPDATE company_order_supply SET credits=${balance} - ?, refill_hour=MAX(refill_hour, ?)
       WHERE industry=? AND {gate}`, ...refill, orderCredits, hour, c.industry]);
      d.orders.push({id:input.id,quantity,remaining:quantity,price,createdAt:now});
      message = `已承接 ${quantity} 單位，單價 ${price} Token。接單滿一小時後可在整點交貨，每次依序處理最多 5 筆，共用產能與庫存。`;
      break;
     }
     case 'stock-target':if(!Number.isSafeInteger(input.quantity)||input.quantity<0||input.quantity>1000)throw new CompanyError('備貨目標限 0～1,000。',400);d.stockTarget=input.quantity;message=`備貨目標設定為 ${input.quantity} 單位，可上架供其他公司採購。`;break;
     case 'equipment':{
      if(d.equipment>=5)throw new CompanyError('設備已達 5 級。');const cost=d.equipment*2000000;if(d.cash<cost)throw new CompanyError('公司資金不足。');d.cash-=cost;d.equipmentCost+=cost;d.equipment++;amount=-cost;message=`設備提升至 ${d.equipment} 級，支出 ${cost} Token。`;break;
     }
     case 'research': {
      if (input.expectedLevel !== undefined && input.expectedLevel !== d.product) {
       throw new CompanyError('產品等級已變動，請重新確認研發費用。');
      }
      const researcher = await stmt(`SELECT * FROM pet_companions WHERE player_id=? AND id=?
        AND company_job=? AND consumed_at=0 AND dead=0`, player.id, d.staff.research || '', c.id).first();
      if (!researcher) throw new CompanyError('請先派任研發主任。');
      const career = JSON.parse(researcher.business_career);
      const skill = petBusiness(publicPet(researcher), career).abilities.research;
      const quote = companyResearchQuote(d.product, skill);
      if (!quote) throw new CompanyError('下級產品的單價超出公司帳務可結算範圍。');
      if (input.expectedCost !== undefined && input.expectedCost !== quote.cost) {
       throw new CompanyError('研發費用已變動，請重新確認。');
      }
      if ((career.hours?.research || 0) < quote.requiredHours) {
       throw new CompanyError(`研發職位需要累積 ${quote.requiredHours} 小時工作經驗。`);
      }
      if (d.cash < quote.cost) throw new CompanyError('研發資金不足。');

      const day = financialDay(d, now);
      d.cash -= quote.cost;
      day.expense += quote.cost;
      day.qualified -= quote.cost;
      d.qualifiedProfit -= quote.cost;
      d.retained -= quote.cost;
      d.bookProfit -= quote.cost;
      d.product = quote.nextLevel;
      amount = -quote.cost;
      message = `產品研發至 Lv.${d.product}，新訂單每單位 ${quote.unitPrice.toLocaleString('zh-TW')} Token，研發費 ${quote.cost.toLocaleString('zh-TW')} Token。`;
      break;
     }
     case 'ipo':{
      if(c.status!=='private')throw new CompanyError('公司已上市。');const unmet=ipoRequirements(c,now).filter(r=>!r.met);if(unmet.length)throw new CompanyError('尚未達到上市條件：'+unmet.map(r=>r.label).join('、'));
      c.status='listed';d.listedAt=now;d.primary=300000;d.ipoPrice=Math.max(1,Math.floor(companyAssets(d)/700000));d.quote=d.ipoPrice;d.history=[{t:now,p:d.quote}];d.listing={state:'normal',low10:0,low5:0,recovery:0,remaining:0,startedAt:now,samples:[],marginSamples:[]};d.news.unshift({t:now,text:`${c.name} 正式上市，開放認購 30 萬股，發行價 ${d.ipoPrice} Token。`});
      changes.push(['INSERT INTO company_holdings(company_id,player_id,quantity,cost) SELECT ?,?,700000,? WHERE {gate}',c.id,player.id,d.capital]);message=`上市審核通過！董事長持有 70 萬股，30 萬股開放認購，募資款進公司。`;break;
     }
     default:throw new CompanyError('不支援的公司操作。',400);
    }
    outcome=await commitCompany({db,company:c,player,input,now,condition,params,changes,message,amount});
   }
  }
 }
 mine=await stmt('SELECT id FROM companies WHERE owner=?',player.id).first();
 const selectedId=query.get('company')||input?.companyId||mine?.id;
 let selected=selectedId?await settleCompany(db,selectedId,now):null;
 const page=Math.max(0,Math.min(10000,Number(query.get('page'))||0)),directory=(await stmt('SELECT c.id,c.name,c.logo,c.industry,c.status,c.created_at,p.name chairman FROM companies c JOIN players p ON p.id=c.owner ORDER BY c.created_at DESC LIMIT 21 OFFSET ?',page*20).all()).results;
 await ensurePetCollection(db,player.id);
 await stmt("UPDATE pet_companions SET business_career=json_set(business_career,'$.seed',lower(hex(randomblob(16)))) WHERE player_id=? AND json_extract(business_career,'$.seed') IS NULL",player.id).run();
 const pets=(await stmt('SELECT * FROM pet_companions WHERE player_id=? AND consumed_at=0',player.id).all()).results.filter(p=>publicPet(p)).map(p=>({...publicPet(p),companyJob:p.company_job,business:petBusiness(publicPet(p),JSON.parse(p.business_career||'{}'))}));
 const offers=(await stmt("SELECT o.*,c.name company_name,c.industry,p.name seller_name FROM company_offers o JOIN companies c ON c.id=o.company_id JOIN players p ON p.id=o.seller WHERE o.status='open' AND c.status<>'closed' ORDER BY o.created_at DESC LIMIT 100").all()).results;
 const ledger=selected?.owner===player.id?(await stmt('SELECT * FROM company_ledger WHERE company_id=? ORDER BY created_at DESC LIMIT 50',selected.id).all()).results:[];
 const fresh=await stmt('SELECT * FROM players WHERE id=?',player.id).first();
 return {player:publicPlayer(fresh),now,outcome,mine:mine?.id||null,company:await publicCompany(db,selected,player.id,now),ipo:selected?ipoRequirements(selected,now):[],pets,offers,ledger,directory:directory.slice(0,20),page,hasNext:directory.length>20};
}
