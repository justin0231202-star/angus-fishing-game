import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import {JOURNEY_ITEMS,JOURNEY_COSTUMES,JOURNEY_HAIR,JOURNEY_RODS} from '../public/journey-gear.mjs';
import {JOURNEY_ATLASES} from '../public/journey-atlas-data.mjs';import {shopItem} from '../public/catalog.mjs';
import {drawAvatar} from '../public/wardrobe.mjs';import {drawJourneyRod,drawJourneyPortrait} from '../public/journey-costumes.mjs';
import {upgradeJourneyOwnership} from '../lib/journey-upgrade.mjs';
const id=()=>crypto.randomUUID();
function fixture(t){const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());for(const n of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+n,'utf8'));
 class Stmt{constructor(text,args=[]){this.text=text;this.args=args;}bind(...args){return new Stmt(this.text,args);}async first(){return sql.prepare(this.text).get(...this.args)||null;}async run(){return sql.prepare(this.text).run(...this.args);}}
 const database={prepare:s=>new Stmt(s),async batch(ss){sql.exec('BEGIN');try{const out=ss.map(s=>sql.prepare(s.text).run(...s.args));sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};const player={id:id()};sql.prepare("INSERT INTO players(id,session_hash,name,score,inventory,equipment,created_at,updated_at) VALUES(?,?,'老玩家',123456,?,?,1,2)").run(player.id,id(),JSON.stringify(['rod-coral','outfit-journey-wukong','outfit-journey-guanyin']),JSON.stringify({outfit:'outfit-journey-wukong',hair:'hair-blue',rod:'rod-coral'}));const get=()=>sql.prepare('SELECT * FROM players WHERE id=?').get(player.id);return {sql,database,player,get};}
test('17 approved designs have 51 distinct independent slot items and valid sprite atlas cells',()=>{
 assert.equal(JOURNEY_ITEMS.length,51);assert.equal(new Set(JOURNEY_ITEMS.map(x=>x.id)).size,51);
 for(const [slot,items] of [['outfit',JOURNEY_COSTUMES],['hair',JOURNEY_HAIR],['rod',JOURNEY_RODS]]){assert.equal(items.length,17);for(const item of items){assert.equal(item.category,slot);assert.equal(shopItem(item.id),item);assert.equal(item.consumable,undefined);assert(item.price>0);const a=JOURNEY_ATLASES[item.atlas];assert(item.column<a.columns);assert.equal(a.xs.length,a.columns+1);assert.equal(a.ys.length,4);}}
});
test('old complete-look owners receive matching hairstyles and rods exactly once, keeping currency and equipped choices',async t=>{
 const f=fixture(t),before=f.get(),results=await Promise.all([upgradeJourneyOwnership(f.database,before),upgradeJourneyOwnership(f.database,before)]),after=f.get(),inventory=JSON.parse(after.inventory);
 assert.equal(after.score,before.score);assert.equal(after.equipment,before.equipment);assert.equal(after.journey_split_version,1);assert.equal(inventory.length,7);assert.equal(new Set(inventory).size,7);for(const slug of ['wukong','guanyin'])for(const slot of ['hair','rod'])assert(inventory.includes(`${slot}-journey-${slug}`));
 assert.equal((await upgradeJourneyOwnership(f.database,after)).inventory,after.inventory);
 // An outfit bought after migration does not grant the other separately sold slots.
 f.sql.prepare("UPDATE players SET inventory=json_insert(inventory,'$[#]','outfit-journey-erlang') WHERE id=?").run(after.id);const later=await upgradeJourneyOwnership(f.database,f.get());assert(!JSON.parse(later.inventory).includes('hair-journey-erlang'));assert(results.every(r=>r.journey_split_version===1));
});
test('failed ownership compensation rolls back the marker and inventory so it can safely retry',async t=>{
 const f=fixture(t),before=f.get();f.sql.exec("CREATE TRIGGER fail_journey BEFORE UPDATE OF journey_split_version ON players BEGIN SELECT RAISE(ABORT,'upgrade fail'); END;");await assert.rejects(upgradeJourneyOwnership(f.database,before),/upgrade fail/);assert.equal(f.get().inventory,before.inventory);assert.equal(f.get().journey_split_version,0);
});
test('clothes and hairstyles genuinely mix with each other and legacy gear; rods render their independently selected skin',()=>{
 const drawn=[],ctx=new Proxy({drawImage:(image,...coords)=>{drawn.push(image.id);coords.forEach(v=>assert(Number.isFinite(v)));},createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>k in o?o[k]:(...values)=>values.forEach(v=>{if(typeof v==='number')assert(Number.isFinite(v));})});
 const sprite=id=>({id,width:200,height:260}),assets={journey:Object.fromEntries(JOURNEY_ITEMS.map(x=>[x.id,sprite(x.id)])),journeyAnchors:Object.fromEntries(JOURNEY_HAIR.map(i=>[i.id,{x:.5,y:.6,w:.25,h:.3}])),wardrobe:Array.from({length:15},(_,i)=>sprite('old-'+i)),wardrobeDefaults:[sprite('body'),sprite('hair'),sprite('face')]};
 drawAvatar(ctx,assets,{outfit:'outfit-journey-wukong',hair:'hair-journey-guanyin'},100,300,150);assert(drawn.includes('outfit-journey-wukong'));assert(drawn.includes('hair-journey-guanyin'));assert(!drawn.includes('hair-journey-wukong'));
 drawn.length=0;drawAvatar(ctx,assets,{outfit:'outfit-journey-wukong',hair:'hair-blue'},100,300,150);assert(drawn.includes('old-5'));assert(!drawn.some(x=>x.startsWith('hair-journey')));
 drawn.length=0;drawAvatar(ctx,assets,{outfit:'outfit-sailor',hair:'hair-journey-erlang'},100,300,150);assert(drawn.includes('old-0'));assert(drawn.includes('hair-journey-erlang'));
 for(const item of JOURNEY_RODS){drawn.length=0;drawJourneyRod(ctx,assets,item,10,120,210,20);assert.deepEqual(drawn,[item.id]);drawJourneyPortrait(ctx,item,320,210,assets);assert(drawn.includes(item.id));}
});
