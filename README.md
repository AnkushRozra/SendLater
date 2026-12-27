# SendLater

**Write a WhatsApp message now and have it sent to people or groups later.**

![The scheduler with recipients, a message and a list of scheduled messages](docs/media/app.webp)

<sub>The recordings show the app under its earlier name, WA Autosend. Shown with sample contacts. More on the [project page](https://ankushrozra.github.io/projects/whatsapp-scheduler/).</sub>

## Run

Needs Node.js 22.12 or newer, and Chrome or Edge.

```
npm install
npm start
```

Open http://localhost:3000. The first time, scan the QR code with WhatsApp → Settings → Linked devices → Link a device. The first startup can take a minute or two.

## Session and restarts

- The login is saved in `.wwebjs_auth/`. After a restart or reboot it reconnects without a QR code. You only need to scan again if you unlink the device from your phone or delete that folder.
- Scheduled messages are saved in `data/messages.json`. A message that came due while the server was off is sent as soon as it reconnects.
- Stop the server with Ctrl+C. That closes Chrome cleanly, which protects the saved session.

## Start automatically at login (Windows)

```
powershell -ExecutionPolicy Bypass -File scripts\install-startup.ps1
Start-ScheduledTask sendlater
```

This runs the server hidden in the background and writes its output to `data/server.log`. To remove it, run `scripts\uninstall-startup.ps1`.

## Notes

- This uses WhatsApp Web unofficially (whatsapp-web.js). Keep the volume low and send to people who know you. Bulk messaging can get a number banned.
- The server only listens on localhost and refuses requests from other websites.
- `.wwebjs_auth/` is your WhatsApp login and `data/` holds your messages. Never share or commit them (both are git-ignored).
- The PC has to be on and logged in when a message is due.

## License

[MIT](LICENSE). Not affiliated with WhatsApp or Meta.
