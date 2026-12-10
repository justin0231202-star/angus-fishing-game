import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, id } from './profession-fixture.mjs';
import { companiesApi } from '../lib/companies-api.mjs';
import { HOUR } from '../public/company-rules.mjs';

const lastOldHour = Date.parse('2026-12-04T19:00:00+08:00');

async function existingCompany(t, { start, quantities, fatigue, goods = 0, raw = 100 }) {
  const f = fixture(t, start);
  const owner = f.player();
  f.sql.prepare('UPDATE players SET score=10000000 WHERE id=?').run(owner.id);
  const call = (input, now = start) => companiesApi({
    database: f.database, player: f.get(owner), publicPlayer: p => p, input, now
  });
  const { company } = await call({ id: id(), action: 'create', name: '舊版公司', industry: 'fish' });
  const roles = ['production', 'finance', 'sales'];
  for (const [index, role] of roles.entries()) {
    const petId = id();
    f.sql.prepare(`INSERT INTO pet_companions
      (player_id,id,target_key,target,ordinal,xp,created_at,business_career)
      VALUES(?,?,'fish:clownfish','{"kind":"fish","index":0}',?,0,0,?)`)
      .run(owner.id, petId, index + 1, JSON.stringify({ seed: role, fatigue }));
    await call({ id: id(), action: 'assign', role, petId });
  }
  const data = (await call(null)).company.data;
  delete data.rulesVersion;
  delete data.stopReason;
  data.raw = raw;
  data.goods = goods;
  data.orders = quantities.map((remaining, i) => ({
    id: 'existing-' + i, remaining, quantity: remaining, price: 10000 + i * 500, createdAt: start
  }));
  f.sql.prepare('UPDATE companies SET data=? WHERE id=?').run(JSON.stringify(data), company.id);
  return async now => {
    const result = await call(null, now);
    return { data: result.company.data, fatigue: result.pets.map(p => p.business.fatigue).sort() };
  };
}

test('old offline hours pay all earned orders, allow automatic rest, then switch partial orders to FIFO exactly once', async t => {
  const options = { start: lastOldHour - 1.5 * HOUR, quantities: [1, 1, 20, 1, 1], fatigue: 80 };
  const online = await existingCompany(t, options);
  const rest = await online(lastOldHour - HOUR);
  assert.deepEqual(rest.fatigue, [68, 68, 68]);
  assert.equal(rest.data.completed, 0);
  const earned = await online(lastOldHour);
  assert.equal(earned.data.completed, 2);
  assert.equal(earned.data.orders[0].id, 'existing-2');
  const partial = 20 - earned.data.orders[0].remaining;
  assert(partial > 0 && partial < 20);
  assert.equal(earned.data.days[0].revenue, 10000 + 10500 + partial * 11000);
  const firstNew = await online(lastOldHour + HOUR);
  assert.equal(firstNew.data.rulesVersion, 125);
  assert.equal(firstNew.data.orders.at(-1).remaining, 1);
  const end = lastOldHour + 4 * HOUR;
  const final = await online(end);
  assert.deepEqual(final.fatigue, [80, 80, 80]);
  assert.match(final.data.stopReason, /罷工/);
  assert(final.data.orders.length >= 1);
  const catchUp = await existingCompany(t, options);
  const caughtUp = await catchUp(end);
  for (const key of ['orders', 'days', 'completed', 'cash', 'raw', 'qualifiedProfit', 'cursor']) {
    assert.deepEqual(caughtUp.data[key], final.data[key]);
  }
  assert.deepEqual(caughtUp.fatigue, final.fatigue);
  assert.deepEqual(await catchUp(end), caughtUp);
});

test('a v124 stock delivery earned before cutover keeps its old immediate eligibility and contract prices', async t => {
  const start = lastOldHour - 5 * 60000;
  const run = await existingCompany(t, { start, quantities: [2, 3], fatigue: 0, goods: 4, raw: 0 });
  const { data } = await run(lastOldHour);
  assert.equal(data.completed, 1);
  assert.equal(data.days[0].revenue, 2 * 10000 + 2 * 10500);
  assert.equal(data.orders[0].remaining, 1);
  assert.equal(data.goods, 0);
});
