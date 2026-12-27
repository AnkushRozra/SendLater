<div align="center">

# SendLater

**Write a WhatsApp message now and have it sent later.**

Pick people or groups, write the message, set the time.<br>
It runs on your own computer, with your own WhatsApp.

![Node.js: 22.12+](https://img.shields.io/badge/Node.js-22.12+-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![WhatsApp: linked device](https://img.shields.io/badge/WhatsApp-linked%20device-25D366?style=flat-square&logo=whatsapp&logoColor=white)
![license: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)

[Get started](#get-started) · [Demo](#demo) · [How it works](#how-it-works) · [Project page](https://ankushrozra.github.io/projects/whatsapp-scheduler/)

</div>

## What SendLater does

WhatsApp has no simple way to schedule a personal message from a computer. SendLater is a small web app that does it. You
link it to your phone once, the way you link WhatsApp Web, and it sends your messages at the time you choose.

> [!IMPORTANT]
> SendLater uses WhatsApp Web unofficially. Use it for a few messages to people who know you. Bulk messaging can get a
> number banned.

## Features

- **People and groups.** Search your chats or type a number, and pick several at once.
- **Survives restarts.** The login and the queue are saved. If a message came due while the PC was off, it is sent when
  the app reconnects.
- **Clear status.** Each message shows as pending, sent or failed, with cancel and retry.
- **Private.** The app only listens on your own computer and refuses requests from other websites.
- **Starts with Windows,** if you want it to.

## Get started

### Requirements

- [Node.js](https://nodejs.org/) 22.12 or newer
- Google Chrome or Microsoft Edge
- WhatsApp on your phone

### Install

```bash
git clone https://github.com/AnkushRozra/SendLater.git
cd SendLater
npm install
npm start
```

### Link your phone

1. Open <http://localhost:3000>. The first start can take a minute or two.
2. On your phone, open **WhatsApp → Settings → Linked devices → Link a device**.
3. Scan the code on the page. You only do this once.

### Schedule a message

1. Search for a person or group, or add a number with its country code, such as `919876543210`.
2. Write the message and choose the time.
3. Click **Schedule**. Leave the app running: the PC has to be on when a message is due.

## Demo

![The scheduler with recipients, a message and a list of scheduled messages](docs/media/app.webp)

<sub>Shown with sample contacts, under the earlier name, WA Autosend.</sub>

## How it works

```mermaid
flowchart LR
  A[Web page] --> B[Queue<br>data/messages.json] --> C[Checks every<br>15 seconds] --> D[WhatsApp Web<br>in a hidden browser] --> E[Sent]
```

[whatsapp-web.js](https://github.com/wwebjs/whatsapp-web.js) runs WhatsApp Web in a hidden browser. Messages that are due
are sent one at a time, with a short pause between them.

## Start with Windows

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install-startup.ps1
Start-ScheduledTask sendlater
```

This runs SendLater hidden in the background each time you log in, and writes its output to `data/server.log`. To remove it:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\uninstall-startup.ps1
```

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port for the web page |
| `CHROME_PATH` | found automatically | Browser to use |
| `NO_SANDBOX` | off | Set to `1` only where Chrome can't start with its sandbox, such as some containers |

## Your data

| Folder | Holds |
|---|---|
| `.wwebjs_auth/` | Your WhatsApp login. Anyone who has it can use your account |
| `data/` | Your messages and the log |

Both stay on your computer and are ignored by Git. Never share them.

## Troubleshooting

| Problem | Try this |
|---|---|
| No code appears | Wait two minutes, then restart. Check that Chrome or Edge is installed, or set `CHROME_PATH` |
| It asks you to scan again | The device was unlinked from the phone. Scan the new code |
| A message failed | Read the reason next to it, then click **Retry** |
| The login was lost after closing | Stop the app with Ctrl+C, so the browser closes cleanly |

## Contributing

Bug reports and ideas are welcome: [open an issue](https://github.com/AnkushRozra/SendLater/issues) or send a pull request.
Good places to start:

- Images and documents
- Repeating messages
- Startup scripts for macOS and Linux

## License

[MIT](LICENSE). Not affiliated with WhatsApp or Meta.
