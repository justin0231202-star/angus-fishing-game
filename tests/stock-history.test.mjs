import test from 'node:test';
import assert from 'node:assert/strict';
import {recordStockPrice,candleBucket,stockChart} from '../public/stock-history.mjs';
const stamp=s=>Date.parse(s+'+08:00');
test('hour/day/month OHLC uses Taipei buckets and preserves exact high/low from quotes',()=>{
 const s={symbol:'TEST'};for(const [t,p] of [['2026-11-30T19:00:00',100],['2026-11-30T19:05:00',120],['2026-11-30T19:10:00',80],['2026-11-30T19:55:00',110],['2026-12-01T09:00:00',110]])recordStockPrice(s,stamp(t),p);
 for(const period of ['hour','day','month']){const c=s.candles[period][0];assert.deepEqual([c.o,c.h,c.l,c.c,c.n],[100,120,80,110,4]);assert.equal(s.candles[period].length,2);}
 assert.equal(candleBucket(stamp('2026-12-01T09:00:00'),'day'),stamp('2026-12-01T00:00:00'));assert.equal(s.high,120);assert.equal(s.low,80);assert.equal(s.highAt,stamp('2026-11-30T19:05:00'));
});
test('bounded histories retain all-time extrema and allow nonoverlapping pages',()=>{
 const s={symbol:'TEST'},start=stamp('2026-01-01T09:00:00');recordStockPrice(s,start,10000);recordStockPrice(s,start+300000,10);
 for(let i=1;i<=500;i++)recordStockPrice(s,start+i*86400000,100+i);
 assert.equal(s.candles.hour.length,168);assert.equal(s.candles.day.length,366);assert(s.candles.month.length<=120);assert.equal(s.high,10000);assert.equal(s.low,10);assert.equal(s.recordedFrom,start);
 const latest=stockChart(s,'day'),older=stockChart(s,'day',latest.candles[0].t);assert.equal(latest.candles.length,60);assert.equal(older.candles.length,60);assert(older.candles.at(-1).t<latest.candles[0].t);assert(latest.hasOlder);assert.equal(stockChart(s,'bad').period,'hour');
});
test('five-minute candles join consecutive known quotes without bridging overnight gaps; bounded pagination remains available',()=>{
 const s={symbol:'TEST'},a=stamp('2026-11-18T19:50:00');recordStockPrice(s,a,100);recordStockPrice(s,a+300000,108);
 assert.deepEqual([s.candles.five[1].o,s.candles.five[1].h,s.candles.five[1].l,s.candles.five[1].c],[100,108,100,108]);
 recordStockPrice(s,stamp('2026-11-19T09:00:00'),108);assert.equal(s.candles.five.at(-1).o,108);assert.equal(s.candles.five.at(-1).n,1);
 for(let i=1;i<=300;i++)recordStockPrice(s,stamp('2026-11-19T09:00:00')+i*300000,100+i);
 assert.equal(s.candles.five.length,264);const chart=stockChart(s,'five');assert.equal(chart.candles.length,60);assert(chart.hasOlder);assert.equal(chart.period,'five');
});
