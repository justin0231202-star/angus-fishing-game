import test from 'node:test';
import assert from 'node:assert/strict';
import { companiesApi } from '../lib/companies-api.mjs';
import { fixture, id } from './profession-fixture.mjs';

test('supplier strikes block new offers and settlement of open goods offers, while cancellation and recovery still work', async t => {
  const now = Date.parse('2026-12-04T10:00:00+08:00');
  const f = fixture(t, now);
  const seller = f.player(), buyer = f.player();
  const call = (actor, input) => companiesApi({ database:f.database, player:f.get(actor), publicPlayer:p=>p, input, now });
  const create = async (actor, name) => {
    f.sql.prepare('UPDATE players SET score=10000000 WHERE id=?').run(actor.id);
    const {company} = await call(actor, {id:id(), action:'create', name, industry:'fish', logo:'🐟'});
    return company.id;
  };
  const companyId = await create(seller, '出貨公司');
  const buyerCompany = await create(buyer, '收貨公司');
  const petId = f.pet(seller);
  await call(seller, {id:id(), action:'assign', role:'production', petId});
  f.sql.prepare("UPDATE companies SET data=json_set(data,'$.goods',10) WHERE id=?").run(companyId);
  const offer = () => ({id:id(), action:'offer-goods', companyId, quantity:2, price:6000});
  const first = offer(), second = offer();
  await call(seller, first);
  await call(seller, second);
  const read = company => JSON.parse(f.sql.prepare('SELECT data FROM companies WHERE id=?').get(company).data);
  const before = read(companyId);
  const buyerCash = read(buyerCompany).cash;
  f.sql.prepare("UPDATE pet_companions SET business_career=json_set(business_career,'$.fatigue',80) WHERE id=?").run(petId);

  const buy = {id:id(), action:'buy-offer', companyId, offerId:second.id};
  await assert.rejects(call(seller, offer()), /罷工/);
  await assert.rejects(call(buyer, buy), /罷工/);
  assert.deepEqual(read(companyId), before);
  assert.equal(read(buyerCompany).cash, buyerCash);
  await call(seller, {id:id(), action:'cancel-offer', companyId, offerId:first.id});
  assert.equal(read(companyId).goods, 8);
  assert.equal(read(companyId).escrowGoods, 2);

  await call(seller, {id:id(), action:'recover', companyId, petId, expectedFatigue:80});
  await call(buyer, buy);
  await call(buyer, buy);
  assert.equal(read(companyId).escrowGoods, 0);
  assert.equal(read(buyerCompany).cash, buyerCash - 12000);
  assert.equal(read(buyerCompany).supplies.fish, 2);
});
