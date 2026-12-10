import test from 'node:test';
import assert from 'node:assert/strict';
import {XP_EQUIPMENT,equipmentBonus,fishingLevel,manualCatchXp,XP_MAX} from '../public/xp-equipment.mjs';
import {SHOP_ITEMS,shopItem} from '../public/catalog.mjs';
test('new equipment has independent IDs, premium prices, three tiers per slot, and preserves old products',()=>{
 assert.equal(XP_EQUIPMENT.length,9);assert.equal(new Set(SHOP_ITEMS.map(i=>i.id)).size,SHOP_ITEMS.length);
 for(const category of ['rod','hook','boat'])assert.deepEqual(XP_EQUIPMENT.filter(i=>i.category===category).map(i=>i.tier),[1,2,3]);
 for(const item of XP_EQUIPMENT){assert.ok(item.price>=10000);assert.ok(item.id.startsWith('xp-'));}
 assert.equal(shopItem('rod-star').price,3000);assert.equal(shopItem('hook-crystal').price,1000);assert.equal(shopItem('boat-coral').price,2000);
 assert.equal(shopItem('xp-rod-star').price,60000);
});
test('only owned equipment in its correct slot counts, adding up to 50 percent',()=>{
 const inventory=XP_EQUIPMENT.map(i=>i.id),equipment={rod:'xp-rod-ocean',hook:'xp-hook-moon',boat:'xp-boat-cosmos'};
 assert.equal(equipmentBonus({inventory,equipment}),50);
 assert.equal(equipmentBonus({inventory:[],equipment}),0);
 assert.equal(equipmentBonus({inventory,equipment:{rod:'xp-boat-cosmos'}}),0);
 assert.equal(equipmentBonus({inventory,equipment:{rod:'rod-star'}}),0);
 assert.equal(equipmentBonus({inventory,equipment:{...equipment,rod:'rod-star'}}),30);
 assert.equal(manualCatchXp({tier:'common'},{inventory,equipment}),75);
 assert.equal(manualCatchXp({tier:'uncommon'},{inventory,equipment:{rod:'xp-rod-tide'}}),73);
 assert.equal(manualCatchXp({tier:'legendary',retired:true},{inventory,equipment}),0);
});
test('level thresholds and cap stay deterministic',()=>{
 assert.equal(fishingLevel(0).level,1);assert.equal(fishingLevel(59).level,1);assert.equal(fishingLevel(60).level,2);
 assert.equal(fishingLevel(239).level,2);assert.equal(fishingLevel(240).level,3);assert.equal(fishingLevel(XP_MAX+500).xp,XP_MAX);
 for(let level=1,total=0;level<70;level++){
  const cost=60*(level**2-(level-1)**2)*(level>=50?100:1);
  assert.equal(fishingLevel(total).level,level);
  assert.equal(fishingLevel(total).needed,cost);
  assert.equal(fishingLevel(total+cost-1).remaining,1);
  total+=cost;
 }
 assert.equal(fishingLevel(XP_MAX).level,70);assert.equal(fishingLevel(XP_MAX).progress,1);
});
