import {eventId} from './cloud.mjs';

const names = {pending: '待審核', approved: '已採納', implemented: '已上線', declined: '未採納'};
const transitions = {
  pending: ['pending', 'approved', 'declined'],
  approved: ['approved', 'implemented', 'declined'],
  declined: ['declined', 'approved'],
  implemented: ['implemented'],
};
const headings = {mine: '我的提案紀錄', board: '已採納的建議', review: '玩家提案'};
const emptyMessage = {
  mine: '你還沒有提過建議。',
  board: '目前還沒有已採納的建議。',
  review: '這個狀態目前沒有提案。',
};
const formatDate = new Intl.DateTimeFormat('zh-TW', {
  timeZone: 'Asia/Taipei', year: 'numeric', month: 'numeric', day: 'numeric',
  hour: '2-digit', minute: '2-digit', hour12: false,
});

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function developmentBrief(item, showMessage) {
  const region = element('div', undefined, 'suggestion-copy');
  const button = element('button', '複製開發需求', 'suggestion-secondary');
  button.type = 'button';
  region.append(button);
  button.onclick = async () => {
    const parts = [item.title, item.details];
    if (item.reply) parts.push('GM 回覆\n' + item.reply);
    const brief = parts.join('\n\n');
    try {
      await navigator.clipboard.writeText(brief);
      showMessage('已複製開發需求。');
    } catch {
      let field = region.querySelector('textarea');
      if (!field) {
        field = element('textarea');
        field.setAttribute('aria-label', '要複製的開發需求');
        field.readOnly = true;
        field.rows = 4;
        region.append(field);
      }
      field.value = brief;
      field.focus();
      field.select();
      showMessage('請複製已選取的開發需求。');
    }
  };
  return region;
}

function reviewForm(item, send, locked) {
  const form = element('form', undefined, 'suggestion-review');
  const status = element('select');
  status.id = 'suggestion-state-' + item.id;
  const statusLabel = element('label', '處理狀態');
  statusLabel.htmlFor = status.id;
  for (const value of transitions[item.status]) status.add(new Option(names[value], value));
  const reply = element('textarea');
  reply.id = 'suggestion-reply-' + item.id;
  reply.maxLength = 1000;
  reply.rows = 2;
  reply.value = item.reply || '';
  const replyLabel = element('label', '回覆玩家（選填）');
  replyLabel.htmlFor = reply.id;
  const button = element('button', '儲存審核結果', 'suggestion-action');
  button.type = 'submit';
  function markChanges() {
    button.disabled = locked() || (status.value === item.status && reply.value.trim() === (item.reply || ''));
  }
  form.addEventListener('input', markChanges);
  form.addEventListener('change', markChanges);
  markChanges();
  form.onsubmit = event => {
    event.preventDefault();
    if (button.disabled || locked()) return;
    send({action: 'review', suggestionId: item.id, status: status.value, reply: reply.value.trim(), revision: item.revision});
  };
  form.append(statusLabel, status, replyLabel, reply, button);
  return form;
}

export function initSuggestions(cloud, {enabled, open}) {
  const get = id => document.getElementById(id);
  const dialog = get('suggestionsDialog');
  const compose = get('suggestionCompose');
  const list = get('suggestionList');
  const viewButtons = Array.from(dialog.querySelectorAll('[data-suggestion-view]'));
  const filter = get('suggestionFilter');
  const showMessage = message => { get('suggestionStatus').textContent = message; };
  let owner, pending, saving = false, canReview = false;
  let view = 'mine', page = 0, hasMore = false, sequence = 0, loading = false;
  const locked = () => Boolean(pending || saving);
  const key = () => 'angus-suggestions:' + owner;
  function storePending(value) {
    pending = value;
    try {
      if (value) sessionStorage.setItem(key(), JSON.stringify(value));
      else sessionStorage.removeItem(key());
    } catch { /* In-memory retries also work when storage is unavailable. */ }
  }
  function controls() {
    for (const button of viewButtons) {
      button.hidden = button.dataset.suggestionView === 'review' && !canReview;
      button.setAttribute('aria-pressed', String(button.dataset.suggestionView === view));
      button.disabled = saving;
    }
    compose.hidden = view !== 'mine';
    for (const input of compose.elements) input.disabled = locked();
    get('suggestionFilterLabel').hidden = view !== 'review';
    filter.disabled = saving;
    get('suggestionRefresh').disabled = loading || saving;
    get('suggestionRetry').hidden = !pending || saving;
    get('suggestionPager').hidden = loading || (page === 0 && !hasMore);
    get('suggestionPage').textContent = '第 ' + (page + 1) + ' 頁';
    get('suggestionPrev').disabled = loading || saving || page === 0;
    get('suggestionNext').disabled = loading || saving || !hasMore;
    get('suggestionListTitle').textContent = headings[view];
    list.setAttribute('aria-busy', String(loading || saving));
    list.inert = saving;
  }
  function renderItem(item) {
    const card = element('article', undefined, 'suggestion-card');
    const top = element('div', undefined, 'suggestion-top');
    const state = element('span', names[item.status], 'suggestion-state');
    state.dataset.state = item.status;
    top.append(element('h4', item.title), state);
    const meta = [item.authorName, formatDate.format(item.createdAt) + ' 提出'];
    if (item.revision > 1) meta.push(formatDate.format(item.updatedAt) + ' 更新');
    card.append(top, element('p', meta.join(' · '), 'suggestion-meta'), element('p', item.details, 'suggestion-text'));
    if (item.reply) card.append(element('p', 'GM 回覆\n' + item.reply, 'suggestion-reply'));
    if (view === 'review' && canReview) {
      card.append(reviewForm(item, send, locked));
      if (item.status === 'approved') card.append(developmentBrief(item, showMessage));
    }
    return card;
  }
  async function load(message = '') {
    const number = ++sequence, playerId = owner;
    loading = true;
    hasMore = false;
    list.replaceChildren();
    showMessage(message || '載入中…');
    controls();
    const params = new URLSearchParams({view, page: String(page)});
    if (view === 'review' && filter.value) params.set('status', filter.value);
    try {
      const data = await cloud.request('suggestions?' + params);
      if (number !== sequence || cloud.player?.id !== playerId) return;
      canReview = data.canReview;
      hasMore = data.hasMore;
      if (page > 0 && !data.items.length) {
        page--;
        return void load(message);
      }
      list.replaceChildren(...data.items.map(renderItem));
      if (!data.items.length) list.append(element('p', emptyMessage[view]));
      showMessage(message || (pending ? '上一筆操作尚待確認。' : ''));
    } catch (error) {
      if (number === sequence && cloud.player?.id === playerId) {
        showMessage([message, error.message, '可點「重新整理」再試一次。'].filter(Boolean).join(' '));
      }
    } finally {
      if (number === sequence) { loading = false; controls(); }
    }
  }
  async function send(payload) {
    if (!enabled() || saving || owner !== cloud.player?.id || (pending && payload)) return;
    if (payload) storePending({id: eventId(), ...payload});
    if (!pending) return;
    const request = pending, playerId = owner;
    saving = true;
    sequence++;
    loading = false;
    controls();
    showMessage('儲存中…');
    try {
      await cloud.request('suggestions', {method: 'POST', body: JSON.stringify(request)});
      if (owner !== playerId || cloud.player?.id !== playerId) return;
      storePending(null);
      if (request.action === 'submit') { compose.reset(); view = 'mine'; page = 0; }
      saving = false;
      await load(request.action === 'submit' ? '已送出建議，審核結果會透過玩家通知告知。' : '已儲存審核結果。');
    } catch (error) {
      if (owner !== playerId || cloud.player?.id !== playerId) return;
      saving = false;
      if (error.status >= 400 && error.status < 500) {
        storePending(null);
        if (error.status === 409) { await load(error.message); return; }
      }
      showMessage(error.message + (pending ? ' 請重新確認送出結果。' : ''));
      controls();
    }
  }
  compose.onsubmit = event => {
    event.preventDefault();
    const title = get('suggestionTitle').value.trim(), details = get('suggestionDetails').value.trim();
    if (!title || !details) { showMessage('請填寫主旨與詳細說明。'); return; }
    void send({action: 'submit', title, details});
  };
  for (const button of viewButtons) button.onclick = () => {
    view = button.dataset.suggestionView;
    page = 0;
    void load();
  };
  filter.onchange = () => { page = 0; void load(); };
  get('suggestionPrev').onclick = () => { page--; void load(); };
  get('suggestionNext').onclick = () => { page++; void load(); };
  get('suggestionRefresh').onclick = () => void load();
  get('suggestionRetry').onclick = () => void send();
  get('suggestionsButton').onclick = () => {
    if (!enabled() || !cloud.player) return;
    if (owner !== cloud.player.id) {
      owner = cloud.player.id;
      compose.reset();
      canReview = Boolean(cloud.player.isGm);
      view = canReview ? 'review' : 'mine';
      page = 0;
      filter.value = 'pending';
      saving = false;
      try { pending = JSON.parse(sessionStorage.getItem(key())); } catch { pending = null; }
      if (pending?.action === 'submit') {
        get('suggestionTitle').value = pending.title;
        get('suggestionDetails').value = pending.details;
      }
    }
    open('suggestionsDialog');
    if (!saving) void load();
  };
}
