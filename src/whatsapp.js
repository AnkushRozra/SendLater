// WhatsApp Web client wrapper: login state, QR code, contacts, sending.
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const { Client, LocalAuth } = require('whatsapp-web.js');

const BROWSER_PATHS = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

const state = { status: 'starting', qr: null, me: null, error: null };

const client = new Client({
  // Session is saved in <project>/.wwebjs_auth, so the QR is only needed once and
  // survives server restarts and reboots (until you log out from the phone).
  authStrategy: new LocalAuth({
    clientId: 'main',
    dataPath: path.join(__dirname, '..', '.wwebjs_auth'),
  }),
  puppeteer: {
    headless: true,
    executablePath: BROWSER_PATHS.find((p) => fs.existsSync(p)),
    // Chrome's sandbox stays on. Set NO_SANDBOX=1 only where Chrome can't start with it (some containers).
    args: process.env.NO_SANDBOX === '1' ? ['--no-sandbox', '--disable-setuid-sandbox'] : [],
  },
});

client.on('qr', async (qr) => {
  state.status = 'qr';
  state.qr = await QRCode.toDataURL(qr);
  console.log('Scan the QR code at http://localhost:' + (process.env.PORT || 3000));
});

client.on('authenticated', () => {
  state.status = 'authenticated';
  state.qr = null;
});

client.on('ready', () => {
  state.status = 'ready';
  state.me = client.info?.pushname || client.info?.wid?.user || null;
  console.log('WhatsApp ready as', state.me);
});

client.on('auth_failure', (msg) => {
  state.status = 'auth_failure';
  state.error = msg;
  console.error('Auth failure:', msg);
});

client.on('disconnected', async (reason) => {
  state.status = 'disconnected';
  state.error = reason;
  state.me = null;
  if (shuttingDown) return;
  // reason 'LOGOUT' means the device was unlinked from the phone; a new QR will be shown.
  console.warn('Disconnected:', reason, '- reconnecting');
  try { await client.destroy(); } catch {}
  start();
});

function start() {
  client.initialize().catch((err) => {
    state.status = 'error';
    state.error = err.message;
    console.error('Failed to start WhatsApp client:', err);
  });
}

let shuttingDown = false;

// Close Chrome cleanly so the saved session isn't corrupted (which would force a new QR scan).
async function stop() {
  shuttingDown = true;
  try { await client.destroy(); } catch {}
}

function isReady() {
  return state.status === 'ready';
}

async function getContacts() {
  // Either call can fail inside WhatsApp Web; use whichever one works.
  const [chatsRes, contactsRes] = await Promise.allSettled([client.getChats(), client.getContacts()]);
  if (chatsRes.status === 'rejected') console.error('getChats failed:', chatsRes.reason?.stack || chatsRes.reason);
  if (contactsRes.status === 'rejected') console.error('getContacts failed:', contactsRes.reason?.stack || contactsRes.reason);
  if (chatsRes.status === 'rejected' && contactsRes.status === 'rejected') throw chatsRes.reason;
  const chats = chatsRes.value || [];
  const contacts = contactsRes.value || [];
  const byId = new Map();
  for (const c of chats) {
    byId.set(c.id._serialized, { id: c.id._serialized, name: c.name || c.id.user, isGroup: c.isGroup });
  }
  for (const c of contacts) {
    if (!c.isMyContact || c.isGroup || !c.id._serialized.endsWith('@c.us')) continue;
    if (byId.has(c.id._serialized)) continue;
    byId.set(c.id._serialized, { id: c.id._serialized, name: c.name || c.pushname || c.number, isGroup: false });
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// Turn a raw phone number (with country code) into a WhatsApp chat id.
async function resolveNumber(number) {
  const digits = String(number).replace(/\D/g, '');
  if (!digits) return null;
  const numberId = await client.getNumberId(digits);
  return numberId ? numberId._serialized : null;
}

async function send(chatId, text) {
  await client.sendMessage(chatId, text);
}

module.exports = { state, start, stop, isReady, getContacts, resolveNumber, send };
