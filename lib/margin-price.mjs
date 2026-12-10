import {nextStockPrice} from '../public/stock-rules.mjs';
export const marginPrice=s=>s.marginPrice??s.price;
// Initialize from the last stored quote, without rewriting historic trades.
export function ensureMarginPrices(data){
 for(const s of data.stocks){s.marginPrice??=s.price;if(s.basket)s.marginBasket??=structuredClone(s.basket);}
 data.marginPricing=1;
}
export function moveMarginPrice(s,movement){s.marginPrice=nextStockPrice(marginPrice(s),movement);delete s.marginEventExact;}
