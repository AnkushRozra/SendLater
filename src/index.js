const path = require('path');
const express = require('express');
const store = require('./store');
const wa = require('./whatsapp');
const scheduler = require('./scheduler');

const PORT = process.env.PORT || 3000;

store.load();
wa.start();
scheduler.start();

const app = express();

// There is no login: refuse requests that other websites make through the user's browser
// (DNS rebinding and cross-site requests), since this server can read chats and send messages.
app.use((req, res, next) => {
  const host = req.headers.host || '';
  const origin = req.headers.origin;
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host) || (origin && origin !== `http://${host}`)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
});
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

function requireReady(req, res, next) {
  if (!wa.isReady()) return res.status(503).json({ error: 'WhatsApp is not connected yet' });
  next();
}

app.get('/api/status', (req, res) => res.json(wa.state));

app.get('/api/contacts', requireReady, async (req, res) => {
  try {
    res.json(await wa.getContacts());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/messages', (req, res) => res.json(store.list()));

// Body: { text, sendAt (ISO), recipients: [{ chatId, chatName } | { number }] }
app.post('/api/messages', requireReady, async (req, res) => {
  const { text, sendAt, recipients } = req.body || {};
  if (!text || !text.trim()) return res.status(400).json({ error: 'Message text is required' });
  if (!sendAt || isNaN(new Date(sendAt))) return res.status(400).json({ error: 'A valid date and time is required' });
  if (!Array.isArray(recipients) || recipients.length === 0) {
    return res.status(400).json({ error: 'Pick at least one recipient' });
  }

  const created = [];
  const errors = [];
  for (const r of recipients) {
    let { chatId, chatName } = r;
    if (!chatId && r.number) {
      chatId = await wa.resolveNumber(r.number);
      chatName = r.number;
      if (!chatId) {
        errors.push(`${r.number} is not on WhatsApp`);
        continue;
      }
    }
    if (!chatId) continue;
    created.push(store.add({ chatId, chatName: chatName || chatId, text, sendAt: new Date(sendAt).toISOString() }));
  }
  scheduler.tick(); // send immediately if the time is already past
  res.status(created.length ? 201 : 400).json({ created, errors });
});

app.post('/api/messages/:id/retry', (req, res) => {
  const msg = store.update(req.params.id, { status: 'pending', error: null });
  if (!msg) return res.status(404).json({ error: 'Not found' });
  scheduler.tick();
  res.json(msg);
});

app.delete('/api/messages/:id', (req, res) => {
  if (!store.remove(req.params.id)) return res.status(404).json({ error: 'Not found' });
  res.status(204).end();
});

// Localhost only: anyone who can reach this server can send messages as you.
app.listen(PORT, '127.0.0.1', () => console.log(`SendLater running at http://localhost:${PORT}`));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    console.log('Shutting down…');
    await wa.stop();
    process.exit(0);
  });
}
