export const CAPTURE_BALLS=Object.freeze([
 {id:'capture-basic',name:'精靈球',price:50000,rate:.05,column:'ball_basic',field:'ballBasic',color:'#f14c4b',style:'basic'},
 {id:'capture-great',name:'高級球',price:100000,rate:.08,column:'ball_great',field:'ballGreat',color:'#4894ff',style:'great'},
 {id:'capture-ultra',name:'超高級球',price:500000,rate:.20,column:'ball_ultra',field:'ballUltra',color:'#ffdc61',style:'ultra'},
 {id:'capture-master',name:'大師球',price:9999999,rate:1,column:'ball_master',field:'ballMaster',purchaseLocked:true,color:'#c889ff',style:'master'}
]);
export const captureBall=id=>CAPTURE_BALLS.find(b=>b.id===id);
