// Modular mythic wardrobe: each slot is independently owned and equipped.
const looks=[
 ['wukong','孫悟空',120000,'#e9b23c','#bb3341','monkey','staff','#bf8050','齊天金甲、鳳翅紫金冠與如意金箍棒。'],
 ['wujing','沙悟淨',80000,'#385d79','#bd4d3d','sha','spade','#bf825b','深藍僧衣、赤焰鬍鬚與降妖寶杖。'],
 ['bajie','豬八戒',80000,'#47424e','#d39293','pig','rake','#f1b1a5','烏紗僧帽、粉色豬耳與九齒釘耙。'],
 ['sanzang','唐三藏',100000,'#d4473e','#edc967','monkcrown','khakkhara','#f3c9a2','錦襴袈裟、五佛寶冠與九環錫杖。'],
 ['buddha','如來佛祖',200000,'#edb53d','#c47831','buddha','orb','#e4b67c','金色法衣、螺髮、蓮座與莊嚴圓光。'],
 ['guanyin','觀音菩薩',180000,'#edf4e8','#58a9a6','veil','vase','#f4d4b6','白衣垂紗、蓮花冠與楊柳淨瓶。'],
 ['manjusri','文殊菩薩',160000,'#e7a83b','#488fa5','bodhi','sword','#edc69c','寶冠法衣、智慧寶劍與青獅紋飾。'],
 ['samantabhadra','普賢菩薩',160000,'#e4e5dd','#9f7ab4','bodhi','lotus','#edc9aa','白金法衣、如意蓮枝與六牙白象紋飾。'],
 ['ksitigarbha','地藏王菩薩',160000,'#bb5142','#ddbd67','dizang','khakkhara','#e9bc94','毘盧僧帽、紅金袈裟與明珠錫杖。'],
 ['ananda','阿難',60000,'#d59a49','#f0cb80','monk','scroll','#e8bd98','赭金僧袍與隨身經卷。'],
 ['kasyapa','伽葉',60000,'#885646','#d7a369','monk','flower','#d7ac84','褐色袈裟與拈花手勢。'],
 ['jade-emperor','玉皇大帝',200000,'#427b79','#dfbd63','emperor','tablet','#e3bc9a','翡翠龍袍、冕旒珠冠與玉笏。'],
 ['sanqing','三清道祖',200000,'#566d9a','#d6dce8','dao','whisk','#e0c9b1','三清道冠、雲紋道袍與玉柄拂塵。'],
 ['erlang','二郎神（楊戩）',150000,'#d2dfe3','#315275','warrior','trident','#e7be9f','銀甲披風、天眼與三尖兩刃刀。'],
 ['zhenyuan','鎮元大仙',140000,'#9673b0','#d4be7d','dao','ginseng','#dfbea0','紫綬仙袍、道冠與人參果。'],
 ['queen-mother','王母娘娘',180000,'#a55893','#edca72','phoenix','peach','#f0c5ac','瑤池鳳冠、霞披仙衣與蟠桃。'],
 ['laojun','太上老君',180000,'#b2a9c8','#f3e9cf','laojun','fan','#e1c8a7','白髮銀鬚、太極道袍與芭蕉寶扇。']
];

const placement={wukong:['a',0],erlang:['a',1],buddha:['a',2],guanyin:['a',3],wujing:['b',0],bajie:['b',1],sanzang:['b',2],ksitigarbha:['b',3],manjusri:['c',0],samantabhadra:['c',1],ananda:['c',2],kasyapa:['c',3],'jade-emperor':['d',0],sanqing:['d',1],zhenyuan:['d',2],'queen-mother':['d',3],laojun:['d',4]};
export const JOURNEY_LOOKS=looks.map(([slug,name,price,robe,accent,head,prop,skin,description])=>({slug,name,price,robe,accent,head,prop,skin,description,atlas:placement[slug][0],column:placement[slug][1]}));
const item=(look,category,row)=>({id:`${category}-journey-${look.slug}`,category,name:look.name+(category==='hair'?'・髮型頭飾':category==='rod'?'・神話釣竿':''),price:category==='outfit'?look.price:Math.round(look.price*(category==='hair'?.35:.5)/5000)*5000,journey:true,journeyPart:category,look:look.slug,atlas:look.atlas,column:look.column,row,description:category==='outfit'?'神話戰裝衣服與披風，可自由搭配其他髮型、臉型與釣竿。':category==='hair'?'獨立髮型與頭飾，可搭配任何衣服與臉型。':'獨立神話釣竿造型，保留原本釣魚操作與能力。',portrait:look});
export const JOURNEY_COSTUMES=JOURNEY_LOOKS.map(l=>item(l,'outfit',0));
export const JOURNEY_HAIR=JOURNEY_LOOKS.map(l=>item(l,'hair',1));
export const JOURNEY_RODS=JOURNEY_LOOKS.map(l=>item(l,'rod',2));
export const JOURNEY_ITEMS=[...JOURNEY_COSTUMES,...JOURNEY_HAIR,...JOURNEY_RODS];
export const journeyPartsFor=slug=>['outfit','hair','rod'].map(slot=>`${slot}-journey-${slug}`);
