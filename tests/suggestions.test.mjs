import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, id } from './profession-fixture.mjs';
import { suggestionsApi } from '../lib/suggestions-api.mjs';

function suggestionsFixture(t) {
  const f = fixture(t);
  const author = f.player();
  const gm = f.player();
  f.sql.prepare('UPDATE players SET is_gm=1 WHERE id=?').run(gm.id);
  const list = (player, params) => suggestionsApi({
    database: f.database, player: f.get(player), query: new URLSearchParams(params), now: f.now()
  });
  const post = (player, input) => suggestionsApi({
    database: f.database, player: f.get(player), input, now: f.now()
  });
  const submit = title => post(author, { action: 'submit', id: id(), title, details: '希望改善遊戲體驗。' });
  const review = (item, status, reply) => post(gm, {
    action: 'review', id: id(), suggestionId: item.id, revision: item.revision, status, reply
  });
  return { ...f, author, gm, list, post, submit, review };
}

test('suggestions validate text and protect transitions, including when two reviewers opened the same version', async t => {
  const f = suggestionsFixture(t);
  for (const [title, details] of [['  ', '改善內容'], ['標'.repeat(81), '改善內容'], ['玩家介面', ' '], ['玩家介面', '詳'.repeat(1501)]]) {
    await assert.rejects(f.post(f.author, { action: 'submit', id: id(), title, details }));
  }
  const { item } = await f.submit('改善任務說明');
  await assert.rejects(f.review(item, 'made-up', '無效狀態'));
  await assert.rejects(f.review(item, 'implemented', '尚未審核'));
  await assert.rejects(f.review(item, 'approved', '長'.repeat(1001)));
  const competing = await Promise.allSettled([
    f.review(item, 'approved', '已有改善計畫。'),
    f.review(item, 'declined', '請提供更多資訊。')
  ]);
  assert.equal(competing.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(competing.filter(result => result.status === 'rejected').length, 1);
  const reviewed = (await f.list(f.gm, { view: 'review' })).items.find(row => row.id === item.id);
  assert.equal(reviewed.revision, item.revision + 1);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS count FROM pet_battle_notices WHERE recipient=? AND actor='suggestion'").get(f.author.id).count, 1);
  const { item: revised } = await f.review(reviewed, reviewed.status, '修正進度說明。');
  assert.equal(revised.reply, '修正進度說明。');
  assert.equal(revised.revision, reviewed.revision + 1);
  const declined = revised.status === 'declined' ? revised : (await f.review(revised, 'declined', '暫緩。')).item;
  assert.deepEqual((await f.list(f.author, { view: 'board' })).items, []);
  assert.equal((await f.list(f.author, { view: 'mine' })).items[0].id, item.id);
  assert.equal((await f.review(declined, 'approved', '重新採用。')).item.status, 'approved');
});

test('paginated public and GM boards filter before paging and do not lose tied timestamps', async t => {
  const f = suggestionsFixture(t);
  const other = f.player();
  const expected = { board: new Set(), mine: new Set(), review: new Set() };
  const insert = f.sql.prepare(
    'INSERT INTO game_suggestions(id,author_id,title,details,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?)'
  );

  for (let i = 0; i < 128; i++) {
    const suggestionId = id();
    const owner = i % 2 ? other : f.author;
    const status = ['pending', 'approved', 'declined', 'implemented'][i % 4];
    insert.run(suggestionId, owner.id, '建議 ' + i, '詳細內容', status, f.now(), f.now());
    if (['approved', 'implemented'].includes(status)) expected.board.add(suggestionId);
    if (owner === f.author) expected.mine.add(suggestionId);
    if (status === 'pending') expected.review.add(suggestionId);
  }
  for (const view of ['board', 'mine', 'review']) {
    const rows = [];
    let page = 0;
    let hasMore = true;
    while (hasMore) {
      assert.ok(page < 16, 'pagination should terminate');
      const params = view === 'review' ? { view, status: 'pending', page } : { view, page };
      const result = await f.list(view === 'review' ? f.gm : f.author, params);
      assert.equal(result.page, page);
      rows.push(...result.items.map(row => row.id));
      hasMore = result.hasMore;
      page++;
    }
    assert.equal(rows.length, expected[view].size, view);
    assert.deepEqual(new Set(rows), expected[view], view);
  }
});
