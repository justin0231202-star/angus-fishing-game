// Shared transparent expression artwork for shop previews and every player's avatar.
export const TROLL_FACES=[
 {id:'smirk',name:'欠揍歪嘴笑',price:1800},
 {id:'sideeye',name:'你繼續掰',price:2000},
 {id:'bruh',name:'是在哈囉',price:2200},
 {id:'laughcry',name:'笑到流淚',price:2600},
 {id:'sunglasses',name:'太強了吧我',price:3000},
 {id:'rage',name:'氣到牙起來',price:2800},
 {id:'deadpan',name:'關我屁事臉',price:2400},
 {id:'sob',name:'我真的會謝',price:2600},
 {id:'tongue',name:'略略略咬我啊',price:2800},
 {id:'scheming',name:'計畫通嘿嘿嘿',price:3200},
 {id:'shocked',name:'蛤你認真喔',price:3000},
 {id:'disgust',name:'嫌棄到不行',price:2800},
];
export function drawTrollFace(ctx,style,x,y,width){
 ctx.save();ctx.translate(x,y);ctx.scale(width/100,width/100);ctx.strokeStyle='#332637';ctx.fillStyle='#332637';ctx.lineWidth=4.2;ctx.lineCap='round';ctx.lineJoin='round';
 const line=(...p)=>{ctx.beginPath();ctx.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.stroke();};
 const curve=(x1,y1,cx,cy,x2,y2)=>{ctx.beginPath();ctx.moveTo(x1,y1);ctx.quadraticCurveTo(cx,cy,x2,y2);ctx.stroke();};
 const oval=(cx,cy,rx,ry,color)=>{ctx.fillStyle=color||'#332637';ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);ctx.fill();};
 const eye=(cx,cy=0,look=0)=>{oval(cx,cy,13,11,'#fffaf0');oval(cx+look,cy,5.5,7);};
 const brow=(cx,tilt=0)=>line(cx-13,-21-tilt,cx+12,-21+tilt);
 const grin=()=>{ctx.fillStyle='#fffaf0';ctx.beginPath();ctx.moveTo(-25,17);ctx.quadraticCurveTo(0,29,28,11);ctx.quadraticCurveTo(12,48,-12,35);ctx.closePath();ctx.fill();ctx.stroke();};
 const tear=(cx,cy)=>{ctx.fillStyle='#63cfff';ctx.beginPath();ctx.moveTo(cx,cy);ctx.quadraticCurveTo(cx-14,cy+24,cx,cy+25);ctx.quadraticCurveTo(cx+14,cy+24,cx,cy);ctx.fill();};
 switch(style){
 case 'smirk':brow(-23,-5);brow(23,4);eye(-23,0,3);line(10,-2,34,-5);curve(-15,25,11,35,32,12);break;
 case 'sideeye':brow(-23,0);brow(23,-5);eye(-23,0,7);eye(23,0,7);line(-37,-5,-10,-5);line(10,-5,37,-5);line(-15,26,19,26);break;
 case 'bruh':brow(-23,7);brow(23,-8);eye(-23,3);eye(23,-3);line(-16,29,0,21,18,28);oval(39,17,3,3);break;
 case 'laughcry':curve(-38,3,-24,-20,-10,3);curve(10,3,24,-20,38,3);oval(0,28,23,19);oval(0,39,13,7,'#f78491');tear(-39,7);tear(39,7);break;
 case 'sunglasses':ctx.fillStyle='#182437';ctx.beginPath();ctx.roundRect(-43,-12,36,25,7);ctx.roundRect(7,-12,36,25,7);ctx.fill();line(-8,-5,8,-5);ctx.strokeStyle='#7de6e7';ctx.lineWidth=3;line(-34,-5,-24,4);line(16,-5,26,4);ctx.strokeStyle='#332637';grin();break;
 case 'rage':brow(-23,9);brow(23,-9);eye(-23,0);eye(23,0);ctx.fillStyle='#fffaf0';ctx.beginPath();ctx.roundRect(-27,21,54,20,4);ctx.fill();ctx.stroke();line(-24,31,24,31);ctx.strokeStyle='#db4b53';line(34,-31,34,-23,42,-23);line(45,-38,45,-30,53,-30);break;
 case 'deadpan':line(-36,-4,-11,-4);line(11,-4,36,-4);line(-30,-17,-14,-17);line(14,-17,30,-17);line(-15,29,16,29);break;
 case 'sob':brow(-23,-7);brow(23,7);line(-35,0,-12,0);line(12,0,35,0);ctx.fillStyle='#73d6f3';ctx.fillRect(-31,2,12,33);ctx.fillRect(19,2,12,33);curve(-19,39,0,15,19,39);break;
 case 'tongue':curve(-36,0,-23,-16,-10,0);eye(23,0);oval(0,26,23,15);ctx.fillStyle='#f17c98';ctx.beginPath();ctx.moveTo(0,27);ctx.lineTo(21,24);ctx.quadraticCurveTo(25,51,11,49);ctx.quadraticCurveTo(0,48,0,27);ctx.fill();ctx.stroke();line(11,29,12,38);break;
 case 'scheming':brow(-23,8);brow(23,-8);line(-36,0,-11,5);line(11,5,36,0);grin();break;
 case 'shocked':brow(-23,-4);brow(23,4);eye(-24,-1);eye(24,-1);oval(0,31,13,20);oval(41,-24,5,9,'#6cc8ef');break;
 case 'disgust':brow(-23,-7);brow(23,5);line(-36,-2,-11,2);line(11,2,36,-5);curve(-18,31,1,13,23,29);ctx.strokeStyle='#819c81';line(-4,10,0,14,5,10);break;
 default:eye(-23);eye(23);curve(-20,22,0,42,20,22);
 }
 ctx.restore();
}
