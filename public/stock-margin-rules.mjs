export const MARGIN_DAILY_RATE=.001, MARGIN_MAINTENANCE=.25;
export function marginValue(p,price,now){
 const value=BigInt(p.quantity)*BigInt(price),principal=p.side==='long'?p.debt:p.notional;
 const elapsed=Math.max(0,Math.floor(now-p.created_at));
 const interest=(BigInt(principal)*BigInt(elapsed)+86399999999n)/86400000000n;
 const equity=(p.side==='long'?value-BigInt(p.debt):BigInt(p.collateral)+BigInt(p.notional)-value)-interest;
 const nominalFee=(value+99n)/100n,fee=nominalFee>0n?nominalFee:1n,payout=equity>fee?equity-fee:0n;
 return {price,value:Number(value),interest:Number(interest),equity:Number(equity),ratio:value?Number(equity)/Number(value):0,closeFee:Number(fee),payout:Number(payout),unrealized:Number(equity-BigInt(p.collateral)-BigInt(p.entry_fee)),realized:Number(payout-BigInt(p.collateral)-BigInt(p.entry_fee)),liquidate:equity*4n<=value};
}
