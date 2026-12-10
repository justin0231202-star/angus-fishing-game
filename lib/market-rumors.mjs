import {COMPANIES} from '../public/stock-rules.mjs';
import {professionTransaction} from './profession-transactions.mjs';
export async function publishRumor({database,player,input,InputError,now,marketSnapshot}){
 if(!/^[a-f0-9-]{36}$/.test(input.id||''))throw new InputError('無效的情報操作。');
 const old=await database.prepare('SELECT payload,result FROM profession_actions WHERE player_id=? AND id=? AND applied=1').bind(player.id,input.id).first();if(old){if(old.payload!==JSON.stringify(input))throw new InputError('請重試原本情報。',409);return JSON.parse(old.result);}
 const company=COMPANIES.find(s=>s.symbol===input.symbol);if(!company||!['good','bad'].includes(input.direction))throw new InputError('請選擇公司與消息方向。');
 const m=await marketSnapshot(database,now),name=player.is_gm?'神祕訪客':player.name,text=`市場傳聞：${name} 聲稱${company.name}${input.direction==='good'?'獲得神祕大單，可能迎來利多':'面臨供貨危機，可能出現利空'}。（未經證實）`;
 m.data.news.unshift({t:now,text,rumor:true});m.data.news=m.data.news.slice(0,60);
 m.data.events=[...(m.data.events||[]).filter(e=>e.remaining>0||e.createdAt>now-86400000).slice(-200),{id:player.id+':'+input.id,kind:'rumor',createdAt:now,remaining:0,text,symbols:[]}];
 return professionTransaction({database,player,input,InputError,now,condition:"p.fake_news>0 AND EXISTS(SELECT 1 FROM stock_market WHERE id='bay' AND revision=?)",params:[m.revision],changes:[['UPDATE players SET fake_news=fake_news-1 WHERE id=? AND {gate}',player.id],["UPDATE stock_market SET data=?,revision=revision+1 WHERE id='bay' AND {gate}",JSON.stringify(m.data)]],result:{message:text}});
}
