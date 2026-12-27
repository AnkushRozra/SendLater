const $ = (id) => document.getElementById(id);

let contacts = [];
let contactsLoaded = false;
const selected = new Map(); // key -> { chatId, chatName } or { number }

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok && !data.created) throw new Error(data.error || res.statusText);
  return data;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---- Connection status ----
const STATUS_LABELS = {
  starting: 'Starting…', qr: 'Scan QR to log in', authenticated: 'Loading chats…',
  ready: 'Connected', disconnected: 'Disconnected', auth_failure: 'Login failed', error: 'Error',
};

async function refreshStatus() {
  try {
    const s = await api('/api/status');
    const badge = $('status');
    badge.textContent = s.status === 'ready' && s.me ? `Connected as ${s.me}` : STATUS_LABELS[s.status] || s.status;
    badge.className = 'badge' + (s.status === 'ready' ? ' ready' : '');
    $('login').classList.toggle('hidden', s.status !== 'qr');
    if (s.qr) $('qr').src = s.qr;
    $('composer').classList.toggle('hidden', s.status !== 'ready');
    if (s.status === 'ready' && !contactsLoaded) loadContacts();
  } catch {
    $('status').textContent = 'Server offline';
  }
}

// ---- Recipients ----
async function loadContacts() {
  contactsLoaded = true;
  try {
    contacts = await api('/api/contacts');
  } catch {
    contactsLoaded = false; // try again on the next status poll
  }
}

function renderContactResults() {
  const q = $('search').value.trim().toLowerCase();
  if (!q) return ($('contacts').innerHTML = '');
  const matches = contacts
    .filter((c) => c.name.toLowerCase().includes(q) || c.id.includes(q))
    .slice(0, 30);
  $('contacts').innerHTML = matches
    .map((c) => `<div class="contact" data-id="${escapeHtml(c.id)}">
        <span>${escapeHtml(c.name)}</span><small>${c.isGroup ? 'Group' : c.id.split('@')[0]}</small>
      </div>`)
    .join('') || '<div class="contact"><small>No matches</small></div>';
}

function renderSelected() {
  $('selected').innerHTML = [...selected.entries()]
    .map(([key, r]) => `<span class="chip">${escapeHtml(r.chatName || r.number)}
        <button type="button" data-key="${escapeHtml(key)}" title="Remove">×</button></span>`)
    .join('');
}

$('search').addEventListener('input', renderContactResults);

$('contacts').addEventListener('click', (e) => {
  const el = e.target.closest('.contact[data-id]');
  if (!el) return;
  const c = contacts.find((x) => x.id === el.dataset.id);
  selected.set(c.id, { chatId: c.id, chatName: c.name });
  $('search').value = '';
  renderContactResults();
  renderSelected();
});

$('addNumber').addEventListener('click', () => {
  const number = $('number').value.replace(/\D/g, '');
  if (number.length < 8) return showFormMsg('Enter the full number with country code', true);
  selected.set('num:' + number, { number });
  $('number').value = '';
  renderSelected();
});

$('selected').addEventListener('click', (e) => {
  const key = e.target.dataset.key;
  if (key) { selected.delete(key); renderSelected(); }
});

// ---- Submit ----
function showFormMsg(text, isError = false) {
  $('formMsg').textContent = text;
  $('formMsg').className = 'formMsg' + (isError ? ' error' : '');
}

function defaultSendAt() {
  const d = new Date(Date.now() + 10 * 60 * 1000);
  d.setSeconds(0, 0);
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
$('sendAt').value = defaultSendAt();

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (selected.size === 0) return showFormMsg('Pick at least one recipient', true);
  const sendAt = new Date($('sendAt').value);
  if (sendAt < new Date() && !confirm('That time is in the past. Send right now?')) return;
  try {
    const { created, errors } = await api('/api/messages', {
      method: 'POST',
      body: { text: $('text').value, sendAt: sendAt.toISOString(), recipients: [...selected.values()] },
    });
    const ok = `Scheduled for ${created.length} recipient${created.length === 1 ? '' : 's'}.`;
    showFormMsg(errors.length ? `${ok} ${errors.join('; ')}` : ok, errors.length > 0);
    if (created.length) {
      selected.clear();
      renderSelected();
      $('text').value = '';
    }
    refreshMessages();
  } catch (err) {
    showFormMsg(err.message, true);
  }
});

// ---- Message list ----
async function refreshMessages() {
  const all = await api('/api/messages').catch(() => null);
  if (!all) return;
  const filter = $('filter').value;
  const list = filter === 'all' ? all : all.filter((m) => m.status === filter);
  $('messages').innerHTML = list.length
    ? list.map((m) => `<div class="msg">
        <div class="msg-head">
          <strong>${escapeHtml(m.chatName)}</strong>
          <span class="status ${m.status}">${m.status}</span>
        </div>
        <div class="msg-text">${escapeHtml(m.text)}</div>
        <div class="msg-meta">
          ${m.status === 'sent' ? 'Sent ' + new Date(m.sentAt).toLocaleString() : 'Scheduled for ' + new Date(m.sendAt).toLocaleString()}
          ${m.error ? ' · ' + escapeHtml(m.error) : ''}
          ${m.status === 'failed' ? `<button class="link" data-retry="${m.id}">Retry</button>` : ''}
          ${m.status !== 'sending' ? `<button class="link danger" data-delete="${m.id}">${m.status === 'pending' ? 'Cancel' : 'Delete'}</button>` : ''}
        </div>
      </div>`).join('')
    : '<p class="empty">Nothing here yet.</p>';
}

$('filter').addEventListener('change', refreshMessages);

$('messages').addEventListener('click', async (e) => {
  const { retry, delete: del } = e.target.dataset;
  if (retry) await api(`/api/messages/${retry}/retry`, { method: 'POST' });
  if (del) await api(`/api/messages/${del}`, { method: 'DELETE' });
  if (retry || del) refreshMessages();
});

refreshStatus();
refreshMessages();
setInterval(refreshStatus, 3000);
setInterval(refreshMessages, 10000);
