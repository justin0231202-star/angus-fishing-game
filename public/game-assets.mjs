import {PROFESSION_ITEMS} from './professions.mjs';
import {DRAGON_ITEMS} from './dragon-wardrobe.mjs';
import {JOURNEY_ITEMS} from './journey-gear.mjs';
import {JOURNEY_ATLASES} from './journey-atlas-data.mjs';
import {axeSprite} from './axe-art.mjs';
import {XP_EQUIPMENT} from './xp-equipment.mjs';
import {gearSvg} from './equipment-art.mjs';
import {MAP_SCENES,SPECIES} from './engine.mjs';
import {loadImage,sliceArtwork,cropArtwork,cropRects} from './art.mjs';

const baseNames=['sea-goddess','lagoon-background','fish-sprites','boat-angler','swimmer-guests','sea-turtle','extra-fish','ic-chips','treasure-chests','hell-fishing-bay','super-swimmers','rick-treasure','sea-creatures','blue-swimmers','npc-boats','monster','shop-gear','shop-boats','ultra-swimmers','shenron-dragon-balls','five-star','akatsuki-guests','lightning-skeleton','travel-map','wardrobe-atlas','empty-default-boats','empty-shop-boats'];
const extraNames=['outfit-pirate','outfit-lab','outfit-rain','hair-violet','hair-mohawk','hair-silver','rod-lightning','rod-flamingo','rod-octopus','boat-duck','boat-ufo','boat-ramen'];
export async function loadGameAssets(progress){
  const images={},prepared={};
  const manifest=[['dragon-bases','./assets/journey/dragon-face-bases.png'],...baseNames.map(n=>[n,`./assets/${n}.png`]),...MAP_SCENES.map(s=>['scene-'+s.id,`./assets/scene-${s.id}.jpg`]),...SPECIES.slice(19).filter(s=>!s.fusion).map(s=>[s.id,`./assets/habitats/${s.id}.webp`]),...extraNames.map(n=>[n,`./assets/${n}.svg`]),...Object.keys(JOURNEY_ATLASES).map(id=>['journey-'+id,`./assets/journey/atlas-${id}.png`])];
  const jobs=[
    ['dragonBases',()=>cropArtwork(images['dragon-bases'],[0,512,1024,1536],[0,512,1024])],
    ...Object.entries(JOURNEY_ATLASES).map(([id,layout])=>['journey-'+id,()=>layout.rowCuts
      ? layout.rowCuts.flatMap((cuts,row)=>cropArtwork(images['journey-'+id],cuts,layout.ys.slice(row,row+2)))
      : cropArtwork(images['journey-'+id],layout.xs,layout.ys)]),
    ['parts',()=>cropArtwork(images['wardrobe-atlas'],[0,375,739,1103,1448],[150,450,820,1086])],
    ...[['emptyBoats','empty-default-boats',4,2],['map','travel-map',1,1],['skeleton','lightning-skeleton',1,1],['akatsuki','akatsuki-guests',2,1],['ultraSwimmers','ultra-swimmers',4,2],['rick','rick-treasure',1,1],['npcBoats','npc-boats',4,2],['fish','fish-sprites',12,3],['turtle','sea-turtle',1,1],['extraFish','extra-fish',2,1],['seaCreatures','sea-creatures',3,1],['boat','boat-angler',4,2],['swimmers','swimmer-guests',4,2],['junk','ic-chips',6,3],['chests','treasure-chests',2,1],['superSwimmers','super-swimmers',4,2],['blueSwimmers','blue-swimmers',4,2]].map(([key,name,count,rows])=>[key,()=>sliceArtwork(images[name],count,rows)]),
    ['emptyShopBoats',()=>cropArtwork(images['empty-shop-boats'],[0,400,843,1265,1707,2172],[0,724])],
    ['shopBoats',()=>cropArtwork(images['shop-boats'],[0,400,843,1265,1707,2172],[0,724])],
    ['shopGear',()=>cropArtwork(images['shop-gear'],[0,394,787,1182,1579,1983],[0,370,793])],
    ['shenron',()=>cropRects(images['shenron-dragon-balls'],[[190,0,1080,1056]])[0]],
    ['dragonBalls',()=>cropRects(images['shenron-dragon-balls'],[[30,1056,199,1225],[202,1056,369,1225],[374,1056,540,1225],[543,1056,713,1225],[715,1056,887,1225],[889,1056,1054,1225],[1058,1056,1227,1225]])],
    ...[['monster','monster'],['fiveStar','five-star']].map(([key,name])=>[key,()=>cropArtwork(images[name],[0,images[name].naturalWidth],[0,images[name].naturalHeight])[0]])
  ];
  progress.start(manifest.length+jobs.length+12);
  await Promise.all(manifest.map(async([key,path])=>{images[key]=await loadImage(path);progress.complete();}));
  for(const [key,prepare] of jobs){
    // Yield between sprite sheets so the real preparation progress can paint.
    await new Promise(resolve=>setTimeout(resolve,0));
    prepared[key]=prepare();progress.complete();
  }
  const premium={},premiumHulls={};
  const raster=img=>{const canvas=document.createElement('canvas');canvas.width=480;canvas.height=320;canvas.getContext('2d').drawImage(img,0,0,480,320);return canvas;};
  await Promise.all(XP_EQUIPMENT.map(async item=>{
    if(item.category==='boat'){
      const [card,hull]=await Promise.all([loadImage(`./assets/equipment/${item.artId}.webp`),loadImage(`./assets/equipment/empty-${item.artId.slice(5)}.webp`)]);
      premium[item.id]=raster(card);premiumHulls[item.id]=raster(hull);progress.complete();progress.complete();
    }else{
      const url=URL.createObjectURL(new Blob([gearSvg({...item,id:item.artId},'sprite')],{type:'image/svg+xml'}));
      try{premium[item.id]=raster(await loadImage(url));progress.complete();}finally{URL.revokeObjectURL(url);}
    }
  }));
  const {parts}=prepared,extra=extraNames.map(n=>images[n]);
  const wardrobeItems=[...JOURNEY_ITEMS,...DRAGON_ITEMS,...PROFESSION_ITEMS];
  const journey=Object.fromEntries(wardrobeItems.map(item=>[item.id,prepared['journey-'+item.atlas][item.row*JOURNEY_ATLASES[item.atlas].columns+item.column]])),journeyAnchors=Object.fromEntries(wardrobeItems.filter(i=>i.category==='hair').map(item=>[item.id,JOURNEY_ATLASES[item.atlas].anchors[item.column]]));
  const assets={...prepared,journey,journeyAnchors,goddess:images['sea-goddess'],axes:[axeSprite(0),axeSprite(1)],premium,premiumHulls,background:images['lagoon-background'],hellBackground:images['hell-fishing-bay'],scenes:Object.fromEntries(MAP_SCENES.map(s=>[s.id,images['scene-'+s.id]])),
    wardrobe:[0,1,2,4,5,6,8,9,10].map(i=>parts[i]).concat(extra.slice(0,6)),wardrobeDefaults:[parts[3],parts[7],parts[11]],
    map:prepared.map[0],skeleton:prepared.skeleton[0],rick:prepared.rick[0],
    fish:[...prepared.fish,...prepared.turtle,...prepared.extraFish,...prepared.seaCreatures,prepared.monster,...SPECIES.slice(19).map(s=>images[s.id])],
    shopGear:[...prepared.shopGear,...extra.slice(6,9)],shopBoats:[...prepared.shopBoats,...extra.slice(9)],emptyShopBoats:[...prepared.emptyShopBoats,...extra.slice(9)]};
  assets.dragonBalls[4]=prepared.fiveStar;return assets;
}
