# Keeping the wire contract in sync

## The wire protocol

- The desktop's Electron main process embeds a token-protected HTTP +
  WebSocket server bound to `0.0.0.0:<port>` (default `8787`, valid range
  1024 to 65535). The pairing token is a 48-character hex string, shown and
  regenerable on the desktop app's **Mobile** page.
- REST: `GET /api/health` (health check) and `GET /api/state` (full
  hydration), both requiring `Authorization: Bearer <token>`.
- REST commands (same bearer token, JSON body): `POST /api/tracker/refresh`
  (`{ trackerId }`), `POST /api/tracker/set-paused`
  (`{ isAutoRefreshPaused, trackerId }`) and `POST /api/tracker/trigger`
  (`{ trackerId }`). All three answer with the full state. The trigger route
  answers before the prompt finishes: the run's `isTriggering` flag and, when
  it fails, its `triggerErrorMessage` arrive on later `usage-snapshot`
  messages, so the app never applies the trigger response to its store.
- REST session commands (same bearer token, JSON body):
  `POST /api/session/refresh` (`{}`, the command takes no arguments) forces
  a fresh read of every session, skipping the desktop's SSH host cache, and
  answers with the full state once that read finished; `POST
  /api/session/interrupt` (`{ hostId?, sessionId }`) stops an OpenCode session
  where it runs (without `hostId`, on the desktop itself) and answers with
  the full state. Unlike the trigger, both routes wait for the desktop, so
  the client allows them longer than `constant.apiClient.timeoutMs` (see
  `sessionInterruptTimeoutMs` and `sessionRefreshTimeoutMs`).
- WebSocket: `/ws` authenticated with `?token=` on the upgrade (React Native
  WebSocket cannot set headers). On every (re)connection the server
  immediately pushes a full `state` message, so reconnects never show stale
  data. Afterwards it pushes live events: `usage-snapshot`,
  `sessions-snapshot`, `session-finished`, `session-waiting`,
  `usage-warning`, and `heartbeat`.
- Stability: a server heartbeat every 30 s (protocol ping plus an app-level
  `heartbeat` message, because React Native cannot observe protocol pings), a
  client liveness watchdog (75 s without any message forces a reconnect), and
  client auto-reconnect with exponential backoff (1 s doubling, capped at
  30 s, reset after a successful connection).
- The transport is plaintext HTTP/WS. That is acceptable because this is a
  personal tool confined to the VPN/LAN; the token prevents casual access
  from other machines on the same networks. There is no TLS.

## Keeping the model and schema mirror in sync

`src/business/model` and `src/business/schema` are a hand-maintained mirror
of the desktop contract. There is no code generation. When the desktop side
changes, update the mobile copies to match:

- Desktop `../usage-pulse/src/shared/business/model/mobile-api-model.ts`
  mirrors to `src/business/model/mobile-api-model.ts`
  (plus `usage-model.ts` / `session-model.ts` and the enums in
  `src/business/enum/`, copied verbatim with the same names and string
  values).
- Desktop `../usage-pulse/src/main/business/schema/mobile-api-schema.ts`
  mirrors to `src/business/schema/mobile-api-schema.ts`.

Run `pnpm test:contract` in both repositories after any change; the schema
contract tests on both sides pin the same wire shapes.

## Idle group threshold

`dashboardIdleGroupAfterMs` is an optional number on the full state: the
WebSocket `state` message and every REST response that answers with the full
state. It is the desktop's **Group idle sessions after** setting in
milliseconds (0 folds every inactive session). The desktop also pushes a
`state` message when its settings are saved, so a change arrives without a
reconnect. The `sessions-snapshot` and `usage-snapshot` messages do not carry
it. An older desktop omits it, and the app then uses
`constant.dashboardIdleGroup.defaultMs`.

The grouping rules are not part of the wire: `session-layout-service.ts` is a
hand-maintained mirror of the desktop's
`src/renderer/src/business/service/session-presentation-service.ts`.

## Session machine identity

`SessionInfo.machineHostname` is the optional OS hostname of the machine the
session runs on: the desktop's own hostname for local sessions, and the
output of `hostname` over SSH for sessions of a configured SSH host. It is
absent when the desktop could not learn it (an older desktop never sends
it). Together with `pid` and `cwd` it builds the deep link that opens the
session in Relay, with its parameters in the order they are built:
`relay://?hostname=<machine>&pid=<pid>&cwd=<cwd>`. A notification stores the
link like that. Every open adds `at`, a timestamp, so Relay treats a
repeated press or tap as a new arrival, and puts it in front of `cwd`:
`relay://?hostname=...&pid=...&at=...&cwd=...`. `cwd` comes last because
Relay reads the link with expo-router, which decodes query values twice, so
a folder path containing `+`, `&`, `#` or `%` may fail to match by folder
while the pid is unaffected; everything after such a path is lost too, which
is why `at` sits before it.
