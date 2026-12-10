import {assetWeek} from '../public/expansion-rules.mjs';
import {marginValue} from '../public/stock-margin-rules.mjs';
export async function weeklyAssetSnapshot(db,market,now=Date.now()){
 const week=assetWeek(now),old=await db.prepare('SELECT * FROM weekly_assets WHERE week=?').bind(week).first();if(old)return {...old,data:JSON.parse(old.data)};
 const snapshot=await db.prepare(`SELECT
 (SELECT json_group_array(json_object('id',id,'name',name,'score',score)) FROM players WHERE is_gm=0) AS players,
 (SELECT json_group_array(json_object('player_id',player_id,'symbol',symbol,'quantity',quantity)) FROM stock_positions WHERE quantity>0) AS positions,
 (SELECT json_group_array(json_object('player_id',player_id,'symbol',symbol,'quantity',quantity,'side',side,'debt',debt,'notional',notional,'collateral',collateral,'entry_fee',entry_fee,'entry_price',entry_price,'created_at',created_at)) FROM stock_margin WHERE status='open') AS margin`).first();
 const players=JSON.parse(snapshot.players),positions=JSON.parse(snapshot.positions),margin=JSON.parse(snapshot.margin),prices=new Map(market.data.stocks.map(s=>[s.symbol,s.price]));
 const marginPrices=new Map(market.data.stocks.map(s=>[s.symbol,s.marginPrice??s.price]));
 const totals=new Map(players.map(p=>[p.id,{name:p.name,cash:p.score,stocks:0,margin:0}]));for(const p of positions){const r=totals.get(p.player_id);if(r)r.stocks+=p.quantity*(prices.get(p.symbol)||0);}for(const p of margin){const r=totals.get(p.player_id);if(r)r.margin+=Math.max(0,marginValue(p,marginPrices.get(p.symbol)||p.entry_price,now).equity);}
 const rows=[...totals].map(([id,p])=>({...p,id,total:p.cash+p.stocks+p.margin})).sort((a,b)=>b.total-a.total||a.id.localeCompare(b.id)).slice(0,100).map(({id,...p})=>p);
 await db.prepare('INSERT INTO weekly_assets(week,created_at,data) VALUES(?,?,?) ON CONFLICT DO NOTHING').bind(week,now,JSON.stringify(rows)).run();const saved=await db.prepare('SELECT * FROM weekly_assets WHERE week=?').bind(week).first();return {...saved,data:JSON.parse(saved.data)};
}
