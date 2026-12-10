const PAGE_SIZE = 20;
const statusLabels = new Map([
  ['pending', '待審核'], ['approved', '已採納'], ['declined', '未採納'], ['implemented', '已上線']
]);
const previousStatuses = new Map([
  ['approved', ['pending', 'approved', 'declined']],
  ['declined', ['pending', 'approved', 'declined']],
  ['implemented', ['approved', 'implemented']],
  ['pending', ['pending']]
]);
const columns = `s.id, s.title, s.details,
                 CASE WHEN p.is_gm = 1 THEN '神祕訪客' ELSE p.name END AS authorName,
                 s.status, s.reply,
                 s.revision, s.created_at AS createdAt, s.updated_at AS updatedAt`;

export class SuggestionError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function requireGM(player) {
  if (player.is_gm !== 1) throw new SuggestionError('只有 GM 可以審核遊戲建議。', 403);
}

function requestId(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)) {
    throw new SuggestionError('建議識別碼無效。');
  }
  return value.toLowerCase();
}

function field(value, label, max, required = true) {
  if (typeof value !== 'string') throw new SuggestionError(`請填寫${label}。`);
  const clean = value.trim();
  if (required && !clean) throw new SuggestionError(`請填寫${label}。`);
  if (clean.length > max) throw new SuggestionError(`${label}最多 ${max} 字。`);
  return clean;
}

async function readItem(database, id) {
  return database.prepare(`SELECT ${columns} FROM game_suggestions s
    JOIN players p ON p.id = s.author_id WHERE s.id = ?`).bind(id).first();
}

async function listItems(database, player, query) {
  const view = query.get('view') ?? 'mine';
  const page = Number(query.get('page') ?? 0);
  if (!Number.isSafeInteger(page * PAGE_SIZE) || !Number.isInteger(page) || page < 0) {
    throw new SuggestionError('頁碼無效。');
  }

  let where;
  let values = [];
  if (view === 'mine') {
    where = 's.author_id = ?';
    values = [player.id];
  } else if (view === 'board') {
    where = "s.status IN ('approved', 'implemented')";
  } else if (view === 'review') {
    requireGM(player);
    const status = query.get('status');
    if (status && !statusLabels.has(status)) throw new SuggestionError('建議狀態無效。');
    where = status ? 's.status = ?' : '1 = 1';
    if (status) values = [status];
  } else {
    throw new SuggestionError('沒有這個建議分頁。');
  }

  const { results } = await database.prepare(`SELECT ${columns} FROM game_suggestions s
    JOIN players p ON p.id = s.author_id WHERE ${where}
    ORDER BY s.updated_at DESC, s.id DESC LIMIT ? OFFSET ?`)
    .bind(...values, PAGE_SIZE + 1, page * PAGE_SIZE).all();
  return { items: results.slice(0, PAGE_SIZE), hasMore: results.length > PAGE_SIZE, page };
}

async function submit(database, player, input, now) {
  const id = requestId(input.id);
  const title = field(input.title, '標題', 80);
  const details = field(input.details, '建議內容', 1500);
  await database.prepare(`INSERT INTO game_suggestions (id, author_id, title, details, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING`).bind(id, player.id, title, details, now, now).run();
  const match = await database.prepare(`SELECT 1 AS ok FROM game_suggestions
    WHERE id = ? AND author_id = ? AND title = ? AND details = ?`).bind(id, player.id, title, details).first();
  if (!match) throw new SuggestionError('這個操作識別碼已經使用。', 409);
  return readItem(database, id);
}

async function review(database, player, input, now) {
  requireGM(player);
  const id = requestId(input.id);
  const suggestionId = requestId(input.suggestionId);
  const revision = input.revision;
  const { status } = input;
  const allowed = previousStatuses.get(status);
  if (!allowed || !Number.isSafeInteger(revision) || revision < 1) {
    throw new SuggestionError('審核狀態或版本無效。');
  }
  const reply = field(input.reply ?? '', '審核回覆', 1000, false);
  const whereReceiptMatches = 'id = ? AND suggestion_id = ? AND reviewer_id = ? AND expected_revision = ? AND status = ? AND reply = ?';
  const receiptFields = [id, suggestionId, player.id, revision, status, reply];
  // Record the decision, change the visible entry and deliver one notice in the same transaction.
  // The decision is admissible only against the revision the reviewer actually saw.
  await database.batch([
    database.prepare(`INSERT INTO suggestion_reviews
        (id, suggestion_id, reviewer_id, expected_revision, status, reply, created_at)
      SELECT ?, s.id, ?, s.revision, ?, ?, ? FROM game_suggestions s
      WHERE s.id = ? AND s.revision = ? AND (s.status <> ? OR s.reply <> ?)
      AND s.status IN (${allowed.map(() => '?').join(', ')}) ON CONFLICT DO NOTHING`)
      .bind(id, player.id, status, reply, now, suggestionId, revision, status, reply, ...allowed),
    database.prepare(`UPDATE game_suggestions SET status = ?, reply = ?, revision = revision + 1, updated_at = ?
      WHERE id = ? AND revision = ? AND EXISTS (SELECT 1 FROM suggestion_reviews WHERE ${whereReceiptMatches})`)
      .bind(status, reply, now, suggestionId, revision, ...receiptFields),
    database.prepare(`INSERT INTO pet_battle_notices (recipient, actor, event, message, created)
      SELECT author_id, 'suggestion', ?, '遊戲建議「' || title || '」審核進度：' || ? , ?
      FROM game_suggestions WHERE id = ? AND revision = ?
        AND EXISTS (SELECT 1 FROM suggestion_reviews WHERE ${whereReceiptMatches})
      ON CONFLICT(recipient,actor,event) DO NOTHING`)
      .bind(id, statusLabels.get(status) + (reply ? '。GM 回覆：' + reply : '。'), now, suggestionId, revision + 1, ...receiptFields)
  ]);

  const recorded = await database.prepare(`SELECT 1 AS ok FROM suggestion_reviews WHERE ${whereReceiptMatches}`)
    .bind(...receiptFields).first();
  if (!recorded) {
    const item = await readItem(database, suggestionId);
    if (!item) throw new SuggestionError('找不到這則建議。', 404);
    throw new SuggestionError('建議狀態已改變或這次沒有修改，請重新整理。', 409);
  }
  return readItem(database, suggestionId);
}

export async function suggestionsApi({ database, player, input = null, query = new URLSearchParams(), now = Date.now() }) {
  if (!player?.id) throw new SuggestionError('請先登入。', 401);
  const canReview = player.is_gm === 1;
  if (!input) return { canReview, ...await listItems(database, player, query) };
  if (input.action === 'submit') return { canReview, item: await submit(database, player, input, now) };
  if (input.action === 'review') return { canReview, item: await review(database, player, input, now) };
  throw new SuggestionError('不支援這個建議操作。');
}
