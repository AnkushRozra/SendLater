// Checks for due messages and sends them one at a time.
const store = require('./store');
const wa = require('./whatsapp');

const TICK_MS = 15 * 1000;
const GAP_MS = 2000; // small pause between sends so bursts look less bot-like

let running = false;

async function tick() {
  if (running || !wa.isReady()) return; // stays pending until WhatsApp is connected
  running = true;
  try {
    for (const msg of store.due()) {
      store.update(msg.id, { status: 'sending' });
      try {
        await wa.send(msg.chatId, msg.text);
        store.update(msg.id, { status: 'sent', sentAt: new Date().toISOString(), error: null });
        console.log(`Sent to ${msg.chatName}`);
      } catch (err) {
        store.update(msg.id, { status: 'failed', error: err.message });
        console.error(`Failed to send to ${msg.chatName}:`, err.message);
      }
      await new Promise((r) => setTimeout(r, GAP_MS));
    }
  } finally {
    running = false;
  }
}

function start() {
  setInterval(tick, TICK_MS);
}

module.exports = { start, tick };
