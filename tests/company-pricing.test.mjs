import test from 'node:test';
import assert from 'node:assert/strict';
import { companiesApi } from '../lib/companies-api.mjs';
import { HOUR } from '../public/company-rules.mjs';
import { fixture, id } from './profession-fixture.mjs';

const start = Date.parse('2026-12-04T09:00:00+08:00');

async function found(t) {
  const f = fixture(t, start);
  const owner = f.player();
  f.sql.prepare('UPDATE players SET score=10000000 WHERE id=?').run(owner.id);
  const call = (input, time = start) => companiesApi({
    database: f.database, player: f.get(owner), publicPlayer: p => p, input, now: time
  });
  const { company } = await call({ id: id(), action: 'create', name: '訂單測試公司', industry: 'fish', logo: '🐟' });
  return { ...f, owner, company, call };
}

test('each product level quotes the server price, persisting the accepted price and order on retry', async t => {
  const { sql, call, company } = await found(t);
  const prices = [14000, 16500, 19000];
  for (const [index, price] of prices.entries()) {
    sql.prepare("UPDATE companies SET data=json_set(data,'$.product',?) WHERE id=?").run(index + 1, company.id);
    const input = { id: id(), action: 'order', companyId: company.id, price: 999999, product: 99 };
    await call(input);
    const state = (await call(input)).company.data;
    assert.deepEqual(state.orders.map(o => o.price), prices.slice(0, index + 1));
    assert.equal(state.orders.at(-1).id, input.id);
    assert.equal(state.orders.at(-1).price, price);
  }
});

test('new and pre-update orders settle at their own prices with the same costs online and offline', async t => {
  async function run(legacy, hourly) {
    const { call, company, sql, owner } = await found(t);
    await call({ id: id(), action: 'order' });
    if (legacy) {
      // A persisted contract accepted by the previous release.
      sql.prepare("UPDATE companies SET data=json_set(data,'$.orders[0].price',10000) WHERE id=?").run(company.id);
    }
    await call({ id: id(), action: 'raw', quantity: 50 });
    for (const [i, role] of ['production', 'finance', 'sales'].entries()) {
      const petId = id();
      sql.prepare(`INSERT INTO pet_companions
        (player_id,id,target_key,target,ordinal,xp,created_at,business_career)
        VALUES(?,?,'fish:clownfish','{"kind":"fish","index":0}',?,0,0,?)`)
        .run(owner.id, petId, i + 1, JSON.stringify({ seed: role }));
      await call({ id: id(), action: 'assign', role, petId });
    }
    const first = (await call(null, start + HOUR)).company.data;
    assert.ok(first.orders[0].remaining > 0 && first.orders[0].remaining < 50);
    assert.equal(first.orders[0].price, legacy ? 10000 : 14000);
    if (hourly) {
      for (let hour = 2; hour < 8; hour++) await call(null, start + hour * HOUR);
    }
    const end = start + 8 * HOUR;
    const state = (await call(null, end)).company.data;
    assert.equal(state.completed, 1);
    assert.equal(state.raw, 0);
    assert.equal(state.days[0].revenue, 50 * (legacy ? 10000 : 14000));
    assert.equal(state.cash - company.data.cash, state.qualifiedProfit);
    assert.equal(state.qualifiedProfit, state.retained);
    assert.deepEqual((await call(null, end)).company.data, state);
    return { cash: state.cash, net: state.qualifiedProfit, expenses: state.days[0].expense };
  }
  const old = await run(true, true);
  const current = await run(false, false);
  assert.deepEqual(current, await run(false, true));
  assert.equal(current.cash - old.cash, 200000);
  assert.equal(current.net - old.net, 200000);
  assert.equal(current.expenses, old.expenses);
});
