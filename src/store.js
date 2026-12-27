// Tiny JSON-file store for scheduled messages. Fine for personal volumes.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'messages.json');

let messages = [];

function load() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(FILE)) {
    messages = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  }
  // A crash mid-send leaves "sending"; retry those on startup.
  for (const m of messages) if (m.status === 'sending') m.status = 'pending';
  save();
}

function save() {
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(messages, null, 2));
  fs.renameSync(tmp, FILE);
}

function list() {
  return [...messages].sort((a, b) => new Date(a.sendAt) - new Date(b.sendAt));
}

function add({ chatId, chatName, text, sendAt }) {
  const msg = {
    id: crypto.randomUUID(),
    chatId,
    chatName,
    text,
    sendAt,
    status: 'pending',
    createdAt: new Date().toISOString(),
    sentAt: null,
    error: null,
  };
  messages.push(msg);
  save();
  return msg;
}

function update(id, fields) {
  const msg = messages.find((m) => m.id === id);
  if (!msg) return null;
  Object.assign(msg, fields);
  save();
  return msg;
}

function remove(id) {
  const before = messages.length;
  messages = messages.filter((m) => m.id !== id);
  save();
  return messages.length !== before;
}

function due(now = new Date()) {
  return messages.filter((m) => m.status === 'pending' && new Date(m.sendAt) <= now);
}

module.exports = { load, list, add, update, remove, due };
