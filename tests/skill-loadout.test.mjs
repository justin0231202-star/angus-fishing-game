import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeLoadout,assignSkill,skillKeySlot} from '../public/skill-loadout.mjs';
test('four active slots normalize saved data and exchange duplicate selections',()=>{
 assert.deepEqual(normalizeLoadout(),['harpoon','blast','chain','ultimate']);
 assert.deepEqual(normalizeLoadout(['steady','blast','blast','invalid','helper']),[null,'blast',null,null]);
 assert.deepEqual(assignSkill(['harpoon','blast','chain','ultimate'],0,'ultimate'),['ultimate','blast','chain','harpoon']);
 assert.deepEqual(assignSkill(['harpoon','blast','chain','ultimate'],1,'helper'),['harpoon','helper','chain','ultimate']);
 assert.deepEqual(assignSkill(['harpoon','blast','chain','ultimate'],1,null),['harpoon',null,'chain','ultimate']);
 assert.deepEqual(assignSkill(null,0,'steady'),normalizeLoadout());
});
test('physical QWER keys map consistently and held, composing or modified input never casts',()=>{
 for(const [slot,code] of ['KeyQ','KeyW','KeyE','KeyR'].entries()){assert.equal(skillKeySlot({code}),slot);for(const field of ['repeat','ctrlKey','altKey','metaKey','shiftKey','isComposing'])assert.equal(skillKeySlot({code,[field]:true}),-1);}
 assert.equal(skillKeySlot({code:'KeyA'}),-1);
});
test('game hotkeys activate the same slot buttons and ignore dialogs, text fields and disabled slots',async t=>{
 const {initSkills}=await import('../public/skills-ui.mjs');const old={document:globalThis.document,localStorage:globalThis.localStorage};t.after(()=>Object.assign(globalThis,old));
 class Node{constructor(){this.children=[];this.dataset={};this.style={setProperty(){}};}append(...items){this.children.push(...items);}replaceChildren(){this.children=[];}setAttribute(){}querySelector(){return null;}}
 const nodes=new Map();let dialog=false;globalThis.document={hidden:false,getElementById(id){if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);},createElement(){return new Node();},querySelector(){return dialog?{}:null;}};globalThis.localStorage={getItem:()=>null};
 const ui=initSkills({player:null},{},{enabled:()=>true,open(){},notice(){},sound(){},poll(){}}),bar=nodes.get('skillBar');assert.equal(bar.children.length,4);
 let fired=-1,prevented=0;bar.children.forEach((b,i)=>b.click=()=>fired=i);const event=()=>({code:'KeyW',preventDefault(){prevented++;}});
 assert.equal(ui.handleKey(event()),true);assert.equal(fired,1);assert.equal(prevented,1);
 fired=-1;bar.children[1].disabled=true;ui.handleKey(event());assert.equal(fired,-1);
 bar.children[1].disabled=false;dialog=true;assert.equal(ui.handleKey(event()),false);dialog=false;
 assert.equal(ui.handleKey({...event(),target:{closest:()=>({})}}),false);
 globalThis.document.hidden=true;assert.equal(ui.handleKey(event()),false);assert.equal(fired,-1);
});

test('click casting uses only equipped, unlocked and ready attacks',async()=>{
 const {clickAttackSkill}=await import('../public/skill-loadout.mjs'),rank=(p,id)=>p.ranks[id]||0,p={ranks:{ultimate:1,chain:1,blast:1,harpoon:1},skillCooldowns:{ultimate:2000}};
 assert.equal(clickAttackSkill(['ultimate','chain','blast','helper'],p,1000,rank),'chain');p.skillCooldowns.chain=2000;assert.equal(clickAttackSkill(['ultimate','chain','blast','helper'],p,1000,rank),'blast');p.ranks.blast=0;assert.equal(clickAttackSkill(['ultimate','chain','blast','helper'],p,1000,rank),null);assert.equal(clickAttackSkill(['harpoon',null,null,null],p,1000,rank),'harpoon');
});
