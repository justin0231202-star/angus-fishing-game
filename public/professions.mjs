export const PROFESSIONS=[
 {id:'thunder',name:'雷潮術師',accent:'#66d8ff',parts:['雷潮法袍','銀雷髮型','雷霆三叉竿']},
 {id:'hunter',name:'深海獵人',accent:'#ed9a47',parts:['深海獵裝','深青束髮','追獵魚叉竿']},
 {id:'tamer',name:'契約馴獸師',accent:'#68ce96',parts:['契約外衣','翠玉亂髮','靈木契約竿']},
 {id:'guardian',name:'潮汐守衛',accent:'#91b9ff',parts:['潮汐戰甲','金冠短髮','守護船錨竿']},
 {id:'phantom',name:'幻影釣客',accent:'#bc88ef',parts:['幻影短袍','紫影馬尾','幻月鐮鉤竿']},
 {id:'pirate',name:'海盜',accent:'#e57566',parts:['海盜船長服','船長帽與頭巾','掠寶彎刀竿']},
 {id:'beggar',name:'乞丐',accent:'#c3ad6e',parts:['丐幫百衲衣','布帶亂髮','打狗青竹竿']}
];
export const professionById=id=>PROFESSIONS.find(p=>p.id===id);
export const PROFESSION_ITEMS=PROFESSIONS.flatMap((job,column)=>['outfit','hair','rod'].map((category,row)=>({
 id:`${category}-profession-${job.id}`,category,name:`${job.name}・${job.parts[row]}`,price:[100000,35000,50000][row],
 profession:job.id,journey:true,atlas:'professions',column,row,portrait:{accent:job.accent},
 description:`${job.name}專屬造型；完成轉職後才可購買與裝備。純外觀，不增加能力。`
})));
export const professionAllowed=(player,item)=>!item?.profession||player?.profession===item.profession;
export const TRANSFER_LEVEL=50,TRANSFER_XP=60*49**2,TRANSFER_CATCHES=20,TRANSFER_CASTS=10;

export const JOB_LEVELS=[1,10,15,20,30];
export const jobCost=level=>10000+500*level*level;
export const jobRequiredXp=level=>{let xp=0;for(let i=1;i<Math.min(70,level);i++)xp+=jobCost(i);return xp;};
export const JOB_XP_MAX=jobRequiredXp(70);
export function jobProgress(xp=0){xp=Math.max(0,Math.min(JOB_XP_MAX,Number(xp)||0));let level=1,start=0;while(level<70&&xp>=start+jobCost(level)){start+=jobCost(level++);}return {level,xp,current:xp-start,needed:level===70?0:jobCost(level)};}
export const jobCatchXp=(species,automatic=false)=>Math.floor(2*(species?.king?300:({common:100,uncommon:140,rare:200,epic:250,legendary:300}[species?.tier]||100))*(automatic?.25:1));
export const professionLabel=p=>p?.profession?`${professionById(p.profession)?.name||''}・${p.name}｜Lv.${jobProgress(p.jobXp??p.job_xp).level}`:p?.name||'';
const skills={
 thunder:[['雷針','attack',8,1,'快速電擊單一目標。'],['跳躍雷鏈','attack',14,3,'電弧在三個敵人之間傳導。'],['雷紋結界','slow',18,3,'雷紋造成傷害並短暫緩速。'],['蓄雷護罩','guard',22,1,'為自己或隊友提供短暫減傷護罩。'],['雷龍巡海','attack',45,5,'雷龍巡海，分段打擊前方敵人。']],
 hunter:[['穿浪魚叉','attack',8,1,'精準的單體魚叉攻擊。'],['獵物標記','mark',15,1,'標記敵人，追擊期間受到的職業傷害提高。'],['倒鉤牽制','slow',18,1,'倒鉤攻擊並短暫牽制。'],['獵手翻身','dash',20,1,'迅速向指定位置移動並獲得短暫減傷。'],['深淵貫獵','attack',45,4,'巨型魚叉穿過前方多個目標。']],
 tamer:[['協同撲擊','pet-attack',8,1,'與出戰寵物協同攻擊。'],['海之撫慰','pet-heal',18,1,'恢復自己或隊友存活寵物的生命。'],['守護契約','pet-guard',20,1,'替出戰寵物提供減傷契約。'],['群獸號令','pet-power',25,1,'強化自己與附近隊友的寵物。'],['靈獸共鳴','pet-attack',45,3,'靈獸共鳴，發動多目標協同攻擊。']],
 guardian:[['潮盾撞擊','guard-attack',8,1,'盾擊目標，自己短暫減傷。'],['護航水幕','guard',18,1,'為自己或隊友提供保護水幕。'],['船錨牽制','slow',20,3,'船錨落下，牽制附近敵人。'],['替你扛','share',25,1,'分擔一位隊友的部分傷害，最多轉移自身生命的 15%。'],['海神壁壘','group-guard',45,1,'為同場隊友展開短暫減傷壁壘。']],
 phantom:[['影鉤','attack',8,1,'迅捷的幻影鉤擊。'],['踏浪換位','dash',16,1,'短距離位移並留下殘影。'],['真假難辨','evade',22,1,'召出分身，短暫降低受到的傷害。'],['影縛魚線','slow',20,1,'影線牽制目標；控制後獲得短暫抗性。'],['幻海百釣','attack',45,5,'幻影同時出鉤，總傷害依目標分配。']],
 pirate:[['扒手鉤','steal',8,1,'對怪攻擊；對玩家嘗試偷取小額 Token。'],['臭魚煙霧彈','slow',18,3,'臭魚煙霧造成傷害與短暫緩速。'],['海盜登船','board',20,1,'衝向目標，發動近身攻擊。'],['鸚鵡放風','mark',20,1,'鸚鵡標記敵人，協助追蹤。'],['交出便當錢','steal',45,4,'幽靈船攻擊；一次只對一位玩家進行搶劫判定。']],
 beggar:[['打狗棒法','attack',8,1,'三段連打，共用一次傷害額度。'],['大爺賞點吧','beg',60,1,'同地圖其他玩家各自隨機扣 0～5,000 Token 並收到通知，晴日海灣也適用。'],['破碗反擊','counter',20,1,'短暫格擋，受職業攻擊時反擊一次。'],['就地躺平','rest',25,1,'原地休息逐步回血；移動或受傷即中斷。'],['降龍十八掌','attack',45,4,'金龍連掌，最後一掌震退。']]
};
export const JOB_SKILLS=PROFESSIONS.flatMap(p=>skills[p.id].map(([name,mode,cooldown,count,summary],i)=>({id:`job-${p.id}-${i}`,profession:p.id,index:i,name,mode,cooldown,count,levels:[JOB_LEVELS[i]],glyph:['✦','◈','◎','❖','✧'][i],color:p.accent,summary,damage:[85,100,100,110,190][i]})));
export const jobSkill=id=>JOB_SKILLS.find(s=>s.id===id);
const q=(title,materials,trial,steps=5)=>({title,materials:materials.map(([name,realm,icon],i)=>({id:'material-'+i,name,realm,icon,x:.22+i*.25,y:.69+(i%2)*.10})),trial,steps});
export const JOB_QUESTS={
 thunder:q('借我一點電',[['蓄電水晶','mtk','💎'],['避雷裝置零件','wafer','⚙'],['雷潮引導晶','moon','🔮']],'保護避雷裝置',5),
 hunter:q('獵物，別想跑',[['追蹤浮標','hawaii','🎯'],['獵物蹤跡','mtk','🐾'],['稀有獵魚樣本','moon','🐟']],'限時追獵移動靶',5),
 tamer:q('牠不是工具，是夥伴',[['契約貝殼','sunny','🐚'],['靈獸飼料','cat','🍚'],['小海龜的契約','hawaii','🐢']],'護送小海龜撤離',5),
 guardian:q('今天這艘船我罩的',[['漂流物資','hawaii','📦'],['船體修補板','mtk','🪵'],['護航船錨','sunny','⚓']],'護送漁船擋下三波攻擊',3),
 phantom:q('你看得到，打不到',[['幻影碎片一','konoha','🔮'],['幻影碎片二','moon','🔮'],['封印寶箱','underworld','🔒']],'閃避追擊、取回寶箱',6),
 pirate:q('我要成為海賊王',[['藏寶圖碎片','hawaii','🗺'],['沉船鑰匙','underworld','🗝'],['最後的藏寶座標','moon','🧭']],'登船奪寶並逃離追兵',6),
 beggar:q('大爺，我真的會武功',[['破鞋','mtk','👟'],['有洞的飯碗・向討飯師父領取','sunny','🥣'],['打狗竹棒・向討飯師父領取','konoha','🎋']],'擊退搶便當的狂暴怪',5)
};
export const trialAction=job=>({thunder:'防守',hunter:'瞄準',tamer:'護送',guardian:'格擋',phantom:'閃避',pirate:'登船',beggar:'棒擊'})[job]||'行動';
