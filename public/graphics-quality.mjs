export const GRAPHICS_MODES=Object.freeze({
 power:Object.freeze({name:'省電',fps:20,dpr:1,pixels:900000,particles:24,scale:.3,effects:2,glow:0}),
 standard:Object.freeze({name:'標準',fps:30,dpr:1.25,pixels:1600000,particles:64,scale:.6,effects:4,glow:0}),
 high:Object.freeze({name:'高畫質',fps:60,dpr:2,pixels:3200000,particles:120,scale:1,effects:6,glow:1})
});
export const graphicsMode=id=>GRAPHICS_MODES[id]||GRAPHICS_MODES.standard;
export function canvasResolution(width,height,dpr,mode){const q=graphicsMode(mode),ratio=Math.min(Math.max(.1,dpr||1),q.dpr,Math.sqrt(q.pixels/Math.max(1,width*height)));return {width:Math.max(1,Math.round(width*ratio)),height:Math.max(1,Math.round(height*ratio))};}
export function effectDetail(mode,owner,player,x,boatX=.5){return mode==='power'||owner&&owner!==player&&(mode!=='high'||Math.abs(x-boatX)>.35);}
