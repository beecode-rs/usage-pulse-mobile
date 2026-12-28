# Features

The detail behind the README's feature list: what each feature does, its
settings, and its edge cases.

## Dashboard

<img src="../screenshots/dashboard.png" height="480" alt="Dashboard with usage cards and session rows" />

<img src="../screenshots/dashboard-waiting-working.png" height="480" alt="Dashboard with a Claude Code session in progress" />

The dashboard mirrors the desktop app: one usage card per tracker plus live
session rows, updated over the WebSocket connection. On every (re)connection
the desktop pushes a full state snapshot first, so the dashboard never shows
stale data; if the connection drops, the app reconnects automatically.

Each usage card has a **⋯** menu with three commands for the desktop, each
running on the desktop itself. **Trigger now** sends the tracker's tiny trigger
prompt to open a fresh 5-hour window (the prompt and the model are set per
tracker in the desktop app). **Refresh now** polls the tracker right away.
**Pause auto-refresh** / **Resume auto-refresh** toggles its polling.

While the trigger prompt runs the card shows "Sending trigger prompt…". When
it exits cleanly the desktop polls the tracker, so the new window appears; if
it failed, the card shows why (for example the `claude` CLI was not found).
The desktop answers a trigger at once and reports the run over the WebSocket,
so the command works even though it takes longer than the app's five second
request timeout. An older desktop without the trigger route ignores the
command.

Sessions are listed newest activity first. A session that is neither working
nor waiting and has had no activity for a while is folded into one **Idle
sessions** group at the bottom; tap the group to show or hide its rows. The
time comes from the desktop's Dashboard settings (**Group idle sessions
after**), so both apps fold the same sessions, and a change there reaches the
phone as soon as it is saved. A desktop that does not send the setting yet
means 10 minutes.

**By project**, next to the Sessions title, opens the Sessions screen, which
groups the sessions the way the desktop's Sessions page does: two or more
sessions in the same folder on the same host form a group with the project
name, the host, the path and the status counts. A collapsed group shows its
working and waiting sessions plus the newest idle one, and counts the rest as
hidden; tap it to show them all. Groups and single sessions with something
working or waiting come first.

Claude Code processes that OpenCode starts for its own sessions are left out
by the desktop, so they do not show up twice on the phone either.

Each session row carries a refresh button (the circular arrow at the right of
the row), the same button the desktop has on each session block. It asks the
desktop to re-read the sessions right away, skipping its SSH host cache, so
the row updates without waiting for the next automatic poll; the arrow spins
until the desktop answers. When the fresh read still shows an OpenCode session
as working or waiting but it has had no activity for 30 minutes, the app asks
before it stops the session on its host: **Stop session** interrupts it
through OpenCode (its current step is cancelled and a pending question is
dismissed) and then reads the sessions once more. This is the way out for a
session whose client went away, for example one left waiting on a question
nobody can answer. Claude Code sessions refresh only: there is no way to
interrupt them.

Both session commands wait for the desktop to finish, so the app gives them
longer than its usual five second request timeout (25 seconds for a stop, 40
for a refresh), because reaching an SSH host can take that long. If the phone
gives up anyway, the arrow stops spinning and nothing is offered, and the
desktop still pushes the fresh list over the WebSocket. An older desktop
without the routes ignores the commands.

## Notifications

<img src="../screenshots/notification-session-finished.png" height="480" alt="Local notification shown when a session finishes" />

When a session finishes (transitions from BUSY or WAITING to IDLE), a session
starts waiting for your input, a usage window crosses the 85% (high usage) or
95% (limit reached) threshold upward, a usage limit is reset (a window reads
lower than before), or a tracker enters an error state, the app shows a local
notification. On Android these use the `usage-pulse-alerts`
channel, or a per-sound channel when a custom notification sound is
configured (see [Sounds](#sounds) below).

Limitations:

- Notifications are local only (no push relay, no accounts). They are
  delivered while the app is running and connected, in the foreground or
  backgrounded-but-alive. They are **not** delivered when the app has been
  killed.
- `expo-notifications` does not work inside Expo Go (SDK 53+). Verify
  notifications with a [development build](./development.md).

## Sounds

Each notification event has its own sound setting — one for session finished,
one for session waiting. The options are System default, None (silent), and
six bundled `.wav` sounds: Beep, Chime, Ding, Fanfare, Ping, and Success.
Tapping an option in settings previews the sound. Defaults are Success for
session finished and Chime for session waiting. The usage reset notification
always plays Fanfare, the same sound as on the desktop.

On Android, notifications without a custom sound use the "Usage Pulse alerts"
channel (`usage-pulse-alerts`); each custom sound gets its own channel
("Session alerts · \<sound\>"), so Android's per-channel notification
settings keep working.

## Settings

<img src="../screenshots/settings-connection.png" height="480" alt="Connection settings with host, port, and pairing token" />

**Connection** — host, port, and pairing token for the desktop server.
**Test connection** verifies the setup and reports the exact failure:
success with the desktop app version, an unauthorized error for a bad
token, or a network failure. Saved settings live in the app's on-device
storage, so a reinstall loses them.

<img src="../screenshots/settings-system.png" height="480" alt="App settings with theme and notification sound" />

**System** — theme (light, dark, or auto to follow the system setting) and
the per-event notification sound pickers.

The settings screen opens from the **Settings** link in the dashboard's
connection banner.
