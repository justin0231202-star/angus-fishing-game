export const COMPANY_COST=10000000,COMPANY_CAPITAL=8000000,RAW_COST=5000,HOUR=3600000,DAY=86400000,TOTAL_SHARES=1000000;
// Persisted company cash, profit and other financial balances share this accounting limit.
export const COMPANY_LEDGER_LIMIT = 1_000_000_000_000;
export const COMPANY_EXHAUSTION = 80;
export const RECOVERY_COST_PER_POINT = 500;
export const INDUSTRIES=[{id:'fish',name:'漁業',icon:'🐟',product:'精製海鮮',benefit:'品質加成'},{id:'pet',name:'寵物食品',icon:'🐾',product:'營養罐罐',benefit:'員工士氣'},{id:'rod',name:'釣具',icon:'🎣',product:'精密釣具',benefit:'生產加成'},{id:'bio',name:'生技',icon:'🧪',product:'恢復補給',benefit:'疲勞舒緩'},{id:'ship',name:'航運',icon:'🚢',product:'運輸服務券',benefit:'交貨效率'},{id:'tech',name:'科技',icon:'💻',product:'智慧設備',benefit:'研發加成'}];
export const ATTRIBUTES={management:'管理',finance:'財務',marketing:'行銷',research:'研發',production:'生產',negotiation:'交涉'};
export const JOBS=[{id:'production',name:'生產主管',attrs:['production','management'],tier:1},{id:'sales',name:'業務經理',attrs:['marketing','negotiation'],tier:1},{id:'finance',name:'財務經理',attrs:['finance','management'],tier:1},{id:'research',name:'研發主任',attrs:['research','production'],tier:2},{id:'manager',name:'總經理',attrs:['management','negotiation'],tier:3},{id:'purchase',name:'採購主任',attrs:['negotiation','finance'],tier:3}];
// NPC customers lock this unit price when a company accepts their order.
export function companyOrderUnitPrice(productLevel) {
  if (!Number.isSafeInteger(productLevel) || productLevel < 1) return null;
  if (productLevel <= 3) return 14_000 + (productLevel - 1) * 2_500;
  // Each upgrade from level L >= 3 adds 1,250 × L; sum those gains from level 3.
  const price = 19_000 + 625 * (productLevel - 3) * (productLevel + 2);
  return Number.isSafeInteger(price) && price <= COMPANY_LEDGER_LIMIT ? price : null;
}

// A new unit must fit in the ledger on its own. Larger orders can settle in installments.
export function companyResearchQuote(productLevel, researchAbility = 0) {
  const currentPrice = companyOrderUnitPrice(productLevel);
  const nextLevel = productLevel + 1;
  const unitPrice = companyOrderUnitPrice(nextLevel);
  if (currentPrice === null || unitPrice === null || !Number.isSafeInteger(researchAbility) || researchAbility < 0) return null;

  const cost = Math.floor(3_000_000 * productLevel * (1 - Math.min(0.3, researchAbility / 500)));
  const unitPriceGain = unitPrice - currentPrice;
  return { nextLevel, cost, requiredHours: 24 * productLevel, unitPrice, unitPriceGain,
    breakEvenUnits: Math.ceil(cost / unitPriceGain) };
}

export const companyDay=t=>Math.floor((t+28800000)/DAY);
export const companyAssets=d=>d.cash+d.raw*RAW_COST+(d.goods+(d.escrowGoods||0))*RAW_COST+Object.values(d.supplies||{}).reduce((n,q)=>n+q*RAW_COST,0)+Math.floor(d.equipmentCost/2);
export function companyTier(d){const assets=companyAssets(d);return assets>=50000000&&d.qualifiedProfit>=5000000?3:assets>=20000000&&d.completed>=20?2:1;}
export function petBusiness(pet,career={}){
 let h=2166136261;for(const char of (career.seed||pet.businessSeed||pet.id))h=Math.imul(h^char.charCodeAt(0),16777619)>>>0;
 const keys=Object.keys(ATTRIBUTES),specialty=keys[h%keys.length],abilities={};
 for(let i=0;i<keys.length;i++){const key=keys[i],hours=Object.entries(career.hours||{}).reduce((n,[job,v])=>n+(JOBS.find(j=>j.id===job)?.attrs.includes(key)?v:0),0);abilities[key]=Math.round(25+((h>>>(i*4))%21)+(key===specialty?15:0)+3*Math.sqrt(pet.level)+pet.stage*4+Math.min(20,Math.log2(1+hours)*2));}
 return {abilities,specialty:ATTRIBUTES[specialty],fatigue:career.fatigue||0,hours:career.hours||{},title:Object.values(career.hours||{}).reduce((a,b)=>a+b,0)>=168?'經理':Object.values(career.hours||{}).reduce((a,b)=>a+b,0)>=72?'主任':Object.values(career.hours||{}).reduce((a,b)=>a+b,0)>=24?'專員':'助理'};
}
export function companyProfit7(d,now){return (d.days||[]).filter(x=>x.day>=companyDay(now)-6&&x.day<=companyDay(now)).reduce((n,x)=>n+x.qualified,0);}
export function ipoRequirements(c,now){const d=c.data;return [{label:'淨資產達 1 億',met:companyAssets(d)>=100000000},{label:'成立滿 14 天',met:now-c.created_at>=14*DAY},{label:'最近 7 天合格營業獲利為正',met:companyProfit7(d,now)>0},{label:'完成 20 筆系統訂單',met:d.completed>=20}];}
