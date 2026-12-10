import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, id } from './profession-fixture.mjs';
import { companiesApi } from '../lib/companies-api.mjs';
import { COMPANY_LEDGER_LIMIT, companyOrderUnitPrice, companyResearchQuote, HOUR } from '../public/company-rules.mjs';

const start = Date.parse('2026-12-09T09:00:00+08:00');

async function researchCompany(t) {
  const f = fixture(t, start);
  const owner = f.player();
  f.sql.prepare('UPDATE players SET score=10000000 WHERE id=?').run(owner.id);
  const call = (input = null, now = start) => companiesApi({
    database: f.database, player: f.get(owner), publicPlayer: p => p, input, now
  });
  const { company } = await call({ id: id(), action: 'create', name: '研發漁業', industry: 'fish', logo: '🐟' });
  const change = edits => {
    const data = JSON.parse(f.sql.prepare('SELECT data FROM companies WHERE id=?').get(company.id).data);
    f.sql.prepare('UPDATE companies SET data=? WHERE id=?').run(JSON.stringify({ ...data, ...edits }), company.id);
  };
  change({ cash: 100_000_000, completed: 20, product: 3 });
  async function assign(role, ordinal) {
    const petId = id();
    f.sql.prepare(`INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,created_at,business_career)
      VALUES (?,?,'fish:clownfish','{"kind":"fish","index":0}',?,0,0,?)`)
      .run(owner.id, petId, ordinal, JSON.stringify({ seed: role, hours: {research: 72} }));
    const assigned = await call({ id: id(), action: 'assign', petId, role });
    return assigned.pets.find(pet => pet.id === petId);
  }
  return { ...f, call, change, assign };
}

test('research above level three increases unit margin proportionally to its price and respects accounting precision', () => {
  for (const level of [1, 2, 3, 4, 10, 100, 10_000, 39_999]) {
    const quote = companyResearchQuote(level);
    assert.equal(quote.nextLevel, level + 1);
    assert.equal(quote.requiredHours, level * 24);
    assert.equal(quote.unitPrice - companyOrderUnitPrice(level), quote.unitPriceGain);
    assert.equal(quote.breakEvenUnits, level === 1 ? 1200 : 2400);
    assert.equal(companyResearchQuote(level, 999).breakEvenUnits, level === 1 ? 840 : 1680);
  }
  assert.equal(companyResearchQuote(3).unitPrice, 22_750);
  assert.equal(companyResearchQuote(4).unitPrice, 27_750);
  assert.ok(companyOrderUnitPrice(40_000) <= COMPANY_LEDGER_LIMIT);
  assert.equal(companyResearchQuote(40_000), null);
  for (const level of [0, -1, 2.5, Number.MAX_SAFE_INTEGER, Infinity]) {
    assert.equal(companyResearchQuote(level), null);
  }
});

test('research above the former cap locks only new orders at the new price and deducts one discounted fee', async t => {
  const { sql, call, assign, change } = await researchCompany(t);
  const before = (await call({ id: id(), action: 'order' })).company.data;
  const request = { id: id(), action: 'research', expectedLevel: 3 };
  await assert.rejects(call(request), /研發主任/);
  const pet = await assign('research', 1);
  const { cost } = companyResearchQuote(3, pet.business.abilities.research);
  const input = { ...request, expectedCost: cost };
  await assert.rejects(call({ ...input, expectedCost: 1 }), /費用已變動/);
  change({ cash: cost - 1 });
  await assert.rejects(call(input), /研發資金不足/);
  change({ cash: before.cash });
  const updated = (await call(input)).company.data;
  assert.equal(updated.cash, before.cash - cost);
  assert.equal(updated.product, 4);
  assert.equal(updated.days[0].expense, cost);
  assert.deepEqual([updated.qualifiedProfit, updated.retained, updated.bookProfit], [-cost, -cost, -cost]);
  const retry = await call(input);
  assert.deepEqual(retry.company.data, updated);
  assert.deepEqual(retry.ledger.filter(row => row.kind === 'research').map(row => row.amount), [-cost]);
  await assert.rejects(call({ ...input, id: id() }), /等級已變動/);
  const orders = (await call({ id: id(), action: 'order' })).company.data.orders;
  assert.deepEqual(orders.map(o => o.price), [19_000, 22_750]);
  await assert.rejects(call({ id: id(), action: 'research' }), /96 小時/);
  sql.prepare("UPDATE pet_companions SET business_career=json_set(business_career,'$.hours.research',96) WHERE id=?").run(pet.id);
  assert.equal((await call({ id: id(), action: 'research' })).company.data.product, 5);
});

test('payment near the ledger limit keeps unshipped stock, continues settling and resumes when funds are spent', async t => {
  const { call, change, assign } = await researchCompany(t);
  for (const [i, role] of ['production','finance','sales'].entries()) await assign(role, i + 1);
  const booked = (await call({ id: id(), action: 'order' })).company.data.orders[0];
  change({ product: 4, goods: booked.remaining, cash: COMPANY_LEDGER_LIMIT - 24_000 });
  const time = start + HOUR;
  const first = (await call(null, time)).company.data;
  assert.equal(first.orders[0].remaining, booked.remaining - 1);
  assert.equal(first.goods, booked.remaining - 1);
  assert.match(first.stopReason, /入帳額度/);
  assert.equal(first.days[0].revenue, booked.price);
  assert.deepEqual((await call(null, time)).company.data, first);
  const waiting = (await call(null, time + HOUR)).company.data;
  assert.equal(waiting.days[0].revenue, booked.price);
  await call({ id: id(), action: 'raw', quantity: 500 }, time + HOUR);
  const resumed = (await call(null, time + 2 * HOUR)).company.data;
  assert.equal(resumed.orders.length, 0);
  assert.equal(resumed.goods, 0);
  assert.equal(resumed.days[0].revenue, booked.quantity * booked.price);
});
