import test from 'node:test';import assert from 'node:assert/strict';import {confirmedFirstFish,shouldShowCatchResult} from '../public/catch-result-policy.mjs';import {SPECIES} from '../public/engine.mjs';
test('only the first fish discovery opens the catch result, not repeat or weight records',()=>{
 const result={kind:'fish',index:0},key=SPECIES[0].id;
 assert(confirmedFirstFish({fish:{}},{fish:{[key]:{count:1}}},result));assert(shouldShowCatchResult(result,{isNew:true}));
 assert(!confirmedFirstFish({fish:{[key]:{count:1}}},{fish:{[key]:{count:2}}},result));assert(!shouldShowCatchResult(result,{isNew:false,isRecord:true}));assert(!confirmedFirstFish({fish:{}},{fish:{[key]:{count:2}}},result));
 assert(!shouldShowCatchResult({kind:'monster'},{isNew:false}));assert(shouldShowCatchResult({kind:'monster'},{isNew:true}));
 for(const kind of ['treasure','dragonball','swimmer','axe'])assert(shouldShowCatchResult({kind},{isNew:false}));
});
