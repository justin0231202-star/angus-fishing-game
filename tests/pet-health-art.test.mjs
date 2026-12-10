import test from 'node:test';import assert from 'node:assert/strict';
import {drawPetHealth} from '../public/pet-health-art.mjs';
test('own and other pets display the same numeric HP with bounded health bars',()=>{
 for(const own of [true,false]){const text=[],rects=[],ctx={save(){},restore(){},fillRect(...v){rects.push(v);},strokeText(){},fillText(v){text.push(v);}};
 drawPetHealth(ctx,100,50,123,250,own);assert.deepEqual(text,['123 / 250']);assert(rects.every(r=>r[2]>=0));
 text.length=0;drawPetHealth(ctx,100,50,-5,250,own);assert.deepEqual(text,['0 / 250']);text.length=0;drawPetHealth(ctx,100,50,300,250,own);assert.deepEqual(text,['250 / 250']);
 text.length=0;drawPetHealth(ctx,0,0,10,0,own);assert.equal(text.length,0);
 }
});
