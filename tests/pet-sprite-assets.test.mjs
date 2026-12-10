import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SPECIES} from '../public/engine.mjs';
import {PET_CATALOG} from '../public/pet-rules.mjs';
import {PET_SPRITES} from '../public/pet-sprite-data.mjs';
import {petSprite,petArtPending,drawEvolvedPet} from '../public/pet-sprites.mjs';
test('original pets retain three valid evolution frames inside shipped WebP atlases',()=>{
 assert.deepEqual(Object.keys(PET_SPRITES).sort(),PET_CATALOG.filter(p=>!SPECIES[p.target.kind==='fish'?p.target.index:-1]?.fusion).map(p=>p.key).sort());
 const files=new Map();
 for(const pet of PET_CATALOG.filter(p=>!SPECIES[p.target.kind==='fish'?p.target.index:-1]?.fusion)){const {file,rects}=PET_SPRITES[pet.key];assert.equal(rects.length,3);if(!files.has(file)){const bytes=fs.readFileSync(new URL('../public/assets/pets/'+file,import.meta.url));assert.equal(bytes.subarray(8,16).toString(),'WEBPVP8X');files.set(file,[bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1]);}const [width,height]=files.get(file);
 for(const [x,y,w,h] of rects){assert([x,y,w,h].every(Number.isInteger));assert(x>=0&&y>=0&&w>30&&h>30&&x+w<=width&&y+h<=height,pet.key);}
 }
});
test('evolved art loads once on demand, invalidates cached previews and uses correct orientation',t=>{
 const old={Image:globalThis.Image,window:globalThis.window};t.after(()=>Object.assign(globalThis,old));const pending=[],events=[];
 globalThis.Image=class {set src(value){this.path=value;pending.push(this);}};globalThis.window={dispatchEvent:e=>events.push(e.type)};
 const assets={},target=PET_CATALOG.find(p=>p.key==='fish:paper-butterfly').target;
 assert.equal(petSprite(assets,target,0),null);assert.equal(pending.length,0);
 assert.equal(petArtPending(assets,target,3),true);assert.equal(petSprite(assets,target,2),null);assert.equal(pending.length,1);
 pending[0].onload();assert.equal(petArtPending(assets,target,3),false);assert.equal(assets.petArtVersion,1);assert.deepEqual(events,['pet-art-ready']);
 const scales=[],draws=[],ctx={save(){},restore(){},translate(){},rotate(){},scale:(...v)=>scales.push(v),drawImage:(...v)=>draws.push(v)};
 assert.equal(drawEvolvedPet(ctx,assets,target,0,0,100,3,0,-1,true),true);assert.equal(scales[0][0],-1);assert.deepEqual(draws[0].slice(1,5),PET_SPRITES['fish:paper-butterfly'].rects[2]);
 assert.equal(drawEvolvedPet(ctx,assets,target,0,0,100,3,0,1,true),true);assert.equal(scales[1][0],1);
 const failed={};assert.equal(petArtPending(failed,target,3),true);pending[1].onerror();assert.equal(petArtPending(failed,target,3),false);assert.equal(drawEvolvedPet(ctx,failed,target,0,0,100,3,0,1,true),false);
});
