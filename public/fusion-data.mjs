// Stable IDs: these recipes also define append-only, fusion-only fish identities.
export const FUSION_CHANCE=.6;
export const FUSION_LEVEL=20;
export const FUSION_RECIPES=[
 ['coral-shell','珊瑚甲魚','clownfish','sea-turtle','珊瑚旋甲衝','wave'],
 ['lantern-tentacle','幽燈觸手怪','ghost-lantern-jelly','false-mask-octopus','幽電八爪陣','chain'],
 ['jaw-claw','裂顎雙鉗獸','devil-crab','skeleton-piranha','裂顎鉗殺','blade'],
 ['thunder-spine','雷棘氣球獸','puffer','sea-urchin','雷棘散射','spike'],
 ['butterfly-koi','蝶翼錦鯉','koi','butterfly','彩蝶幻光','light'],
 ['lava-lantern','熔燈魔鰻','lava-eel','lanternfish','熔燈焚潮','flame'],
 ['blade-lobster','劍吻龍蝦','marlin','lobster','雙刃破浪','dash'],
 ['steam-shell','蒸汽幻甲龜','steam-jelly','sea-turtle','蒸汽環流','wave'],
 ['ghost-mask','鬼面幽鯉','ghost-carp','false-mask-octopus','鬼面渦流','void'],
 ['chip-dragon','晶甲金龍','chip-hermit','arowana','晶甲龍光','light']
].map(([id,name,a,b,skill,mode])=>({id,name,parents:[a,b],skill,mode,speciesId:'fusion-'+id}));
export const fusionRecipeForKeys=keys=>Array.isArray(keys)&&keys.length===2?FUSION_RECIPES.find(r=>r.parents.every(id=>keys.includes('fish:'+id))):null;
