# Performance and Battery Analysis: Usage Pulse Mobile

Scope: battery, CPU and memory behaviour of the Expo app in this repo (v0.10.0, RN 0.86, Reanimated 4.5, React Compiler enabled in `app.json:12-15`). The desktop app (`../usage-pulse`) was read only to understand the push protocol. No source code was changed.

All findings cite `file:line`. Paths without a prefix are in this repo; desktop paths are prefixed with `usage-pulse/`.

---

## 1. Summary

The app is small and generally clean: every interval and timeout found is cleared on unmount, all Reanimated loops run on the UI thread and are cancelled in effect cleanups, and listeners are removed. The real costs come from the data flow and from the "always connected" design, not from leaks:

| # | Finding | Impact |
|---|---|---|
| F1 | Desktop pushes a full `sessions-snapshot` every 5 s (default), even when nothing changed. Each one is JSON parsed, Zod validated, written to the store, and re-renders the whole dashboard, including in the background on Android. | High |
| F2 | Android foreground service keeps the JS runtime alive forever while a server is configured; socket, snapshots, heartbeats, 30 s UI tickers and reconnect attempts all keep running in the background. No `AppState` handling anywhere. | High |
| F3 | When the laptop sleeps, the phone detects it only through a 75 s watchdog, then retries every 30 s forever (with the radio and the foreground service active). | High (while laptop asleep) |
| F4 | The usage refresh progress bar animates `width` (a layout prop) continuously at display frame rate for the whole refresh interval, one per tracker card. | Medium |
| F5 | Infinite opacity loops: busy dot per BUSY session, border glow per WAITING session, border glow for 30 s per finished session. Cheap per frame but they keep the UI thread producing frames non-stop while any session is busy or waiting. | Medium |
| F6 | `useAppStateStore()` is used without selectors, so the 30 s `heartbeat` message (whose `lastHeartbeatAt` value is never read by the UI) re-renders the dashboard and the server list route. | Low/Medium |
| F7 | No handling of resume (stale state on iOS, possible timer bursts), network changes, or battery state. | Medium |

---

## 2. Animations

### 2.1 Inventory

All animations use `react-native-reanimated` shared values with `useAnimatedStyle`. There is no `Animated` (core), no Lottie, no `LayoutAnimation`, and no `setInterval` driven visual toggling (grep of `src/` for `Animated.loop`, `lottie`, `useNativeDriver`, `LayoutAnimation` returns nothing).

| Animation | File | Loop | Property | When active |
|---|---|---|---|---|
| Busy status dot "breathing" | `src/ui-component/dashboard/session-status-dot.tsx:45-65` | `withRepeat(withSequence(...), -1)`, 1600 ms cycle (`src/util/constant.ts:86-87`) | `opacity` 1 to 0.35 | Every session with status BUSY (`src/ui-component/dashboard/session-row.tsx:141-145`). Respects reduced motion (`session-status-dot.tsx:26-28`). |
| Waiting border glow | `src/ui-component/dashboard/session-waiting-pulse.tsx:23-40` | infinite, 1200 ms cycle (`constant.ts:90`) | `opacity` of a bordered overlay | Every session with status WAITING (`session-row.tsx:116`). Does NOT check reduced motion. |
| Finished border glow with decay | `src/ui-component/dashboard/session-finished-pulse.tsx:30-53` | infinite wave plus a linear decay over the remaining part of 30 s (`constant.ts:88`) | `opacity` | 30 s after a session goes BUSY to IDLE. After decay reaches 0, the wave keeps running until the parent re-renders with `isPulsing=false` (see 2.3). Does NOT check reduced motion. |
| Refresh icon spin | `src/ui-component/dashboard/session-refresh-button.tsx:38-57` | infinite, 900 ms per turn | `transform.rotate` | Only while a refresh request is in flight. Respects reduced motion. Negligible. |
| Usage refresh progress bar | `src/ui-component/dashboard/usage-refresh-progress-bar.tsx:35-62` | single `withTiming` lasting `nextRefreshAt - now` | `width` in percent | Continuously, for every tracker card whose auto-refresh is not paused. |
| Subagent stack expand/collapse | `src/ui-component/dashboard/session-stack.tsx:123-154` | single 150 ms timing | `paddingBottom`, `opacity`, `translateY` | Only on toggle. Negligible. |

### 2.2 Cost estimate

- **JS thread:** none of the loops wake the JS thread per frame. Reanimated runs `withRepeat`/`withTiming` on the UI runtime; JS is only involved when the effect starts or cancels the animation.
- **UI thread / GPU:** while any loop is active, Reanimated requests a frame callback on every vsync (60 Hz, or 90/120 Hz on high refresh displays) and applies the new style. For `opacity` and `transform` this is a cheap property update plus a recomposite of a small region, but it prevents the display pipeline from going idle. On a static screen the GPU and the display refresh path otherwise do no work at all, so the relevant cost is "screen never idles" rather than "each frame is expensive". With one BUSY session the busy dot alone guarantees continuous frame production for as long as that session works (often many minutes).
- **`width` progress bar (F4):** `width` is a layout prop. Animating it through Reanimated means a layout pass plus a native view update every frame, which is noticeably more expensive than `opacity`/`transform`. The animation lasts the whole refresh interval of the tracker, so with one tracker visible the dashboard never stops rendering frames, even when no session exists. The visual change per frame is sub-pixel for long intervals (a 2 px tall bar, `constant.ts:137`, filling across the card width over minutes), so nearly all of those frames change nothing visible.
- **Re-renders:** the animations do not trigger React re-renders. Re-render cost comes from the tickers and store updates (section 3).

### 2.3 Smaller animation issues

- `SessionFinishedPulse` keeps its infinite wave running after the decay has reached 0 until `isPulsing` flips. The flip is driven by `setTimeout` at `session-row.tsx:66-83`, so in practice it stops near 30 s, but the overlay is fully transparent during any gap. Low impact, noted for completeness.
- `SessionWaitingPulse` and `SessionFinishedPulse` ignore `useReducedMotion`, unlike `SessionStatusDot` and `SessionRefreshButton`.

### 2.4 Discrete blinking instead of smooth pulsing: does it save power?

Evaluated for the busy dot and the waiting glow:

- **Blinking implemented with React state (`setInterval` + `useState`)**: worse for CPU. It wakes the JS thread every 500 to 1000 ms, runs a React render and reconciliation, and crosses to native. The current Reanimated loop never touches JS. Not recommended.
- **Blinking implemented in Reanimated** (for example `withRepeat(withSequence(withTiming(min, {duration: 0}), withDelay(800, withTiming(1, {duration: 0}))), -1)`): saves little or nothing on most devices. Reanimated's frame callback stays registered during `withDelay`, so the UI thread still wakes on every vsync to evaluate the animation; it just writes the same value. The per-frame work drops slightly (no easing math, no property change), and the compositor may skip recomposition for unchanged frames, but frame callback wakeups remain.
- **Where real savings come from:** not running the animation at all when it cannot be seen or when nothing changed. That means pausing when the app is backgrounded or the dashboard is not focused, stopping after a bounded time, and replacing the continuous `width` bar with discrete updates.

Recommendation: keep the smooth pulses (they are already the cheapest way to animate on RN), but bound them:

1. Pause all loops when the dashboard is not focused (`useIsFocused` from expo-router / react-navigation) or `AppState` is not `active`.
2. For WAITING and BUSY, optionally run the loop for a limited number of cycles after a status change (for example 10 cycles), then hold a static high contrast state. Trade-off: less "liveness" for long running sessions. Make it a setting if the live look matters.
3. Apply `useReducedMotion` to the two border glows for consistency.

Note on backgrounding: when the Activity/app is not visible, Android Choreographer and iOS CADisplayLink stop delivering frames to a non-visible window, so Reanimated loops effectively stop while the app is in the background. The gap is a screen that is mounted but covered by another stack screen (settings, about, server list pushed over the dashboard): native-stack keeps the dashboard mounted and Reanimated frame callbacks are not tied to visibility, so these loops most likely keep running there. This should be confirmed with the profiler (section 6) before and after.

---

## 3. Other CPU and memory hot spots

### 3.1 Sessions snapshot every 5 s (F1)

- Desktop polls sessions every `sessionsRefreshIntervalMs`, default 5000 ms (`usage-pulse/src/shared/util/constant.ts:139-143`), and emits `SESSIONS_SNAPSHOT` on every poll whether or not anything changed (`usage-pulse/src/main/business/service/sessions/poll-service-singleton.ts:150-165`). The mobile server broadcasts each one to every connected phone (`usage-pulse/src/main/business/service/mobile-server-service-singleton.ts:182-187`).
- Polling is enabled whenever the mobile server is enabled, even with the desktop window hidden (`poll-service-singleton.ts:102-104`).
- On the phone each message goes through `JSON.parse` (`src/business/service/ws-client-service.ts:147-157`), a full Zod validation (`ws-client-service.ts:97`), then `applyNextState` sets a new `sessions` object (`src/business/service/state-sync-service.ts:109-111`, `src/business/store/app-state-store.ts:12-15`).
- `fetchedAt` changes on every poll (`src/business/model/session-model.ts:52-57`), and every session object is a new reference after parsing. So:
  - `DashboardScreen` re-renders (`src/app/dashboard.tsx:45`).
  - The `[sessions]` effect recomputes finished pulses and calls `setFinishedAtBySessionId` with a new object every time (`dashboard.tsx:58-75`, `src/util/session-finished-pulse-util.ts:49` always returns a fresh object), which causes a second dashboard render.
  - The store subscription at `dashboard.tsx:77-105` runs.
  - Every `SessionRow`, `SessionStack`, `SessionSubagentsSection` receives new `session` props, so React Compiler memoisation cannot skip them; the whole session list re-renders twice every 5 s.
- Estimated cost: two full dashboard renders plus a Zod parse every 5 s, 720 times per hour, foreground and (on Android) background. Payload size grows with session count, subagents and transcript stats.

### 3.2 Heartbeat re-render (F6)

- Desktop sends `{type:'heartbeat'}` every 30 s (`usage-pulse/src/main/controller/mobile-server/ws-broadcaster.ts:39-41, 137`, interval at `usage-pulse/src/shared/util/constant.ts:77`) in addition to a protocol level ping (`ws-broadcaster.ts:133-134`, answered natively, no JS).
- The phone stores `lastHeartbeatAt` (`state-sync-service.ts:100-102`) but no UI reads it (only `app-state-model.ts:7` and the service itself reference it).
- Because `dashboard.tsx:45` and `src/app/index.tsx:24` call `useAppStateStore()` without a selector, each heartbeat re-renders those screens. Children are mostly memoised by the React Compiler, so this is cheaper than F1, but it is pure waste. Its only real use is resetting the watchdog, which `onmessage` already does before dispatch (`ws-client-service.ts:133`).

### 3.3 Per-component 30 s tickers

- Each `SessionRow` owns a `setInterval` of 30 s (`session-row.tsx:56-64`, `constant.ts:89`) and each `UsageTrackerCard` another 30 s interval (`src/ui-component/dashboard/usage-tracker-card.tsx:21, 142-150`). With N sessions and M trackers that is N+M independent timers, each firing at a different phase, so the JS thread wakes up to N+M times per 30 s instead of once.
- They are correctly cleared on unmount (no leak). On Android they keep firing in the background (section 4), re-rendering invisible UI.
- `UsageTrackerCard` also creates `new ZaiPeakUtil()` and `new UsageStalenessUtil()` on every render (`usage-tracker-card.tsx:152, 157`), and `ZaiPeakBanner` another `new ZaiPeakUtil()` (`src/ui-component/dashboard/zai-peak-banner.tsx:40`). Small, but multiplied by the 5 s churn.

### 3.4 Styles recreated each render

`createStyles({ theme })` calls `StyleSheet.create` on every render in most components (`dashboard.tsx:56`, `session-row.tsx:48`, `usage-tracker-card.tsx:140`, `session-stack.tsx:113`, `session-finished-pulse.tsx:25`, `session-waiting-pulse.tsx:20`, `usage-refresh-progress-bar.tsx:26`, `zai-peak-banner.tsx:39`). React Compiler likely memoises these calls because `theme` is stable for a given mode (`src/business/hook/use-theme.ts:7-13` returns a palette from `themeUtil.resolvePalette`), but only if `resolvePalette` returns a stable object reference; that was not verified. Low impact; verify with the React DevTools profiler.

### 3.5 Network requests

- `syncBySavedConfig` runs one HTTP `GET` state (5 s timeout, `src/util/constant.ts:25`, `src/business/service/api-client-service.ts` around line 132) and then opens the WebSocket (`state-sync-service.ts:127-143`). The desktop also sends a full `state` message on every WS connect (`usage-pulse/src/main/business/service/mobile-server-service-singleton.ts:140-164`), so the initial state is fetched twice. Pull-to-refresh (`dashboard.tsx:107-114`) repeats both and tears down a healthy socket (`ws-client-service.ts:29-36`).
- Update check runs once per cold start against GitHub (`src/business/hook/use-update-check-bootstrap.ts:5-9`, `src/business/store/update-check-store.ts:24-44`). Fine.
- No polling from the phone: all live data is pushed. Good.

### 3.6 Memory

- No unbounded arrays, caches or logs found. Listener arrays are replaced and filtered (`ws-client-service.ts:24-63`, `state-sync-service.ts:29-51`). `finishedAtBySessionId` is pruned to currently idle sessions (`session-finished-pulse-util.ts:35-37`). `_createdAndroidChannelIds` is bounded by the number of sounds (`src/business/service/notification-service.ts:20, 52-58`).
- `StateSyncService._ensureWsListeners` registers listeners once and never unsubscribes (`state-sync-service.ts:154-169`); it is a process singleton, so this is fine.
- Only `console.warn/console.error` in the update check (`update-check-store.ts:37, 41`). No log accumulation.
- No keep-awake / wake lock usage in app code (no `expo-keep-awake` dependency in `package.json`). Whether `react-native-background-actions` itself holds a wake lock is not visible in this repo and should be checked in the library or with `adb shell dumpsys power`.

### 3.7 Minor socket details

- On a failed connection both `onerror` and `onclose` fire. `onerror` sets CLOSED and schedules reconnect (`ws-client-service.ts:121-127`); `onclose` sets CLOSED again (`ws-client-service.ts:111-119`). The second `setStatus` triggers another store update and dashboard render for the same status. During the 30 s retry loop this means CONNECTING, CLOSED, CLOSED, three renders per attempt.

---

## 4. Device sleep and background behaviour

### 4.1 Android

- On first sync with a saved server, `BackgroundConnectionService.start()` starts a `connectedDevice` foreground service whose task is a promise that never resolves (`src/business/service/background-connection-service.ts:7-23, 36-40`; manifest wiring in `plugin/with-background-connection-service.ts:7-20`). It is only stopped by `disconnect()` (`state-sync-service.ts:34-37`) or when no config is saved (`state-sync-service.ts:131-134`).
- Effect: the process and JS runtime stay alive indefinitely with the screen off. Everything in section 3 keeps running: 5 s snapshot parse and double dashboard render, 30 s heartbeat render, N+M 30 s tickers, and the reconnect loop. The UI is not visible, so all of this rendering is wasted. This is the purpose of the service (notifications for finished/waiting sessions arrive while backgrounded), so the connection itself must be preserved; the rendering work does not need to be.
- There is no `AppState` usage anywhere in `src/` (grep returns only the zustand `AppStateModel` type), so nothing adapts when the app goes to the background.
- Doze/OEM battery savers: not handled in code. A foreground service keeps the process from being killed, but Wi-Fi and network behaviour in deep Doze depends on device and OEM. Not verifiable from code; test on device.

### 4.2 iOS

- No background mode is configured (`app.json` has no `UIBackgroundModes`; the background service returns early on non-Android at `background-connection-service.ts:8`). iOS suspends the app shortly after it is backgrounded. The socket dies or goes stale, and no notifications arrive while suspended.
- On resume nothing triggers a reconnect or refetch. Recovery depends on the OS delivering `onclose`/`onerror` for the dead socket, or the 75 s watchdog (`ws-client-service.ts:159-164`, `constant.ts:142`). Until then the dashboard can show stale sessions with a "Connected" banner. Timers that were due while suspended fire together on resume (watchdog, 30 s tickers), a small burst.

### 4.3 Laptop with the desktop server goes to sleep

1. The TCP connection usually does not get a FIN, so the socket stays OPEN from the phone's view.
2. Detection is only via the watchdog: no message for 75 s closes the socket (`ws-client-service.ts:159-164`). Worst case detection about 75 s after the last message. The watchdog calls `this._socket?.close()` (a graceful close); on Android the RN WebSocket is backed by OkHttp, which waits for the peer's close frame before cancelling, so `onclose` may arrive noticeably later than 75 s. This is library behaviour, not visible in this repo; measure it.
3. Reconnect backoff: 1 s, 2 s, 4 s, 8 s, 16 s, then capped at 30 s, forever (`ws-client-service.ts:7-11, 166-176`, `constant.ts:140-141`). No jitter, no upper bound on attempts, no "give up and wait for user or network change" state. Each attempt opens a TCP connection to an unreachable LAN address and waits for the connect timeout, then state flips CONNECTING to CLOSED (3 renders, see 3.7).
4. On Android this continues with the screen off under the foreground service for as long as the laptop sleeps (for example overnight: roughly 120 attempts per hour, each one a radio wakeup plus a JS wakeup and renders).
5. No reachability adaptation: no NetInfo, so the loop also runs when the phone is on cellular or a different Wi-Fi where the LAN host can never be reached.

### 4.4 Battery state

No battery level, low power mode or power saver adaptation anywhere (no `expo-battery` dependency in `package.json`, no related code in `src/`).

---

## 5. Proposals (prioritised)

Effort: S = under half a day, M = 1 to 2 days, L = more than 2 days.

### P1 (High, S/M): Do not churn the store on unchanged snapshots

- **Where:** `src/business/service/state-sync-service.ts:109-116`, optionally desktop `usage-pulse/src/main/business/service/sessions/poll-service-singleton.ts:150-165`.
- **Current:** every 5 s snapshot replaces `sessions` and re-renders everything twice (3.1).
- **Proposed (mobile):** in `resolveNextState` for `sessions-snapshot` and `state`, compare the incoming sessions content with the current one ignoring `fetchedAt` (for example a cheap structural compare or comparing `JSON.stringify` of `sessions`, `unreachableHosts`, `errorMessage`, which the raw string already makes cheap), and return the existing `state` object when equal. Also make `resolveFinishedAtBySessionId` return the same object when nothing changed (`session-finished-pulse-util.ts:49`) so the effect at `dashboard.tsx:67` does not force a second render.
- **Proposed (desktop, optional, bigger win):** broadcast `sessions-snapshot` to mobile only when content changed, plus at a slow keep-alive cadence. This also saves parsing and radio time on the phone.
- **Savings:** removes almost all of the 720 per hour double renders when sessions are stable; for long agent runs the snapshot content changes mostly through transcript stats, so savings depend on how often those fields change.
- **Functionality:** preserved. Only `fetchedAt` is dropped from change detection; check whether any UI shows sessions `fetchedAt` (no usage found in the dashboard code reviewed).

### P2 (High, M): Background mode on Android: keep the socket, stop the UI work

- **Where:** new `AppState` listener in `src/app/_layout.tsx:38-60` or in `StateSyncService`; `state-sync-service.ts:39-44`.
- **Current:** in the background every snapshot and heartbeat updates the store and re-renders invisible UI; tickers keep firing (4.1).
- **Proposed:** when `AppState` is `background`, keep the WebSocket and notification path (`_notifyNotificationListenersIfWorthy`, `state-sync-service.ts:253-261`) but skip `applyNextState` for `sessions-snapshot`, `usage-snapshot` and `heartbeat` (keep only the latest raw message in a variable). On `active`, apply the latest kept message once. Pause the 30 s tickers (P6) and animations (P5) via the same flag.
- **Savings:** near zero React work in the background; JS wakeups drop to one short parse per message.
- **Functionality:** preserved: notifications still fire because they are separate desktop messages (`usage-pulse/.../mobile-server-service-singleton.ts:170-180, 194-199`) and are handled before/independent of rendering. UI is up to date instantly on resume.

### P3 (High, M): Smarter offline handling when the laptop sleeps

- **Where:** `src/business/service/ws-client-service.ts:7-11, 159-176`, `src/util/constant.ts:139-143`.
- **Current:** 75 s detection, then retry every 30 s forever, foreground and background (4.3).
- **Proposed:**
  1. When backgrounded, raise the reconnect cap (for example 2 to 5 minutes) and add jitter; in foreground keep 30 s.
  2. After K consecutive failures (for example 10), enter a "dormant" state: stop timers, show "Desktop unreachable, tap to retry", and retry only on `AppState` change to `active`, on a network change (add `@react-native-community/netinfo`, Wi-Fi connected / SSID change), or on user action.
  3. Optionally stop the Android foreground service while dormant and restart it on reconnect, so the persistent notification and process keep-alive are not spent on an unreachable host. Trade-off: no session notifications while dormant, which there could not be anyway since the desktop is asleep.
  4. Use `_closeSocket()` style forced teardown in the watchdog path and immediately schedule the reconnect, instead of relying on a graceful `close()` completing (`ws-client-service.ts:161-163`).
  5. Optionally lower the watchdog to about 2.5 heartbeats (heartbeat is 30 s, so 75 s is already about that; keep it unless P4 changes the heartbeat).
- **Savings:** overnight laptop sleep goes from about 120 radio plus JS wakeups per hour to a handful.
- **Functionality:** preserved in foreground. Trade-off in background: reconnection after the laptop wakes can take up to the background cap (or until the user opens the app). Make the cap a constant.

### P4 (Medium, S): Select only what each screen needs from the store; drop heartbeat state writes

- **Where:** `src/app/dashboard.tsx:45`, `src/app/index.tsx:24`, `state-sync-service.ts:100-102`, `ws-client-service.ts:178-184`.
- **Current:** whole store subscription; heartbeat writes `lastHeartbeatAt` that nothing reads; duplicate CLOSED status writes.
- **Proposed:** use per-field selectors (for example `useAppStateStore((s) => s.sessions)`, or `useShallow`), make `heartbeat` return `state` unchanged (watchdog is already reset in `onmessage`), and early-return in `_setStatus` when the status did not change.
- **Savings:** removes 120 dashboard renders per hour from heartbeats, and 1 render per reconnect attempt; server list route no longer re-renders on data messages.
- **Functionality:** preserved. If a future "last seen" label needs `lastHeartbeatAt`, store it in a ref outside React state or keep the write but do not subscribe to it.

### P5 (Medium, S): Pause animations when not visible; replace the `width` progress bar

- **Where:** `session-status-dot.tsx:45-65`, `session-waiting-pulse.tsx:23-40`, `session-finished-pulse.tsx:30-53`, `usage-refresh-progress-bar.tsx:35-62`.
- **Current:** infinite loops run while mounted, including (likely) when another screen is pushed over the dashboard; the refresh bar animates a layout prop for minutes.
- **Proposed:**
  1. Pass an `isActive` flag (dashboard focused and `AppState` active) into the three pulse components and cancel the loops when false.
  2. Render the refresh bar with `transform: [{ scaleX }]` and `transformOrigin: 'left'` instead of `width` (no layout per frame). Better still, drop the continuous animation and update the bar discretely on the existing 30 s ticker or every 1 percent step, since the change per frame is sub-pixel.
  3. Add `useReducedMotion` to the waiting and finished glows.
  4. Optional: limit WAITING/BUSY pulses to a fixed number of cycles after status change, then static (trade-off: less live feel, make it a setting).
- **Savings:** the dashboard can reach true idle (no frame production) when there are no busy or waiting sessions; the progress bar stops causing per-frame layout. Biggest effect with the screen on and the app idle on the dashboard.
- **Functionality:** preserved. With the discrete bar, motion becomes step-wise every few seconds instead of perfectly smooth; with `scaleX` there is no visual change.

### P6 (Medium, S): One shared clock instead of N+M tickers

- **Where:** `session-row.tsx:52-64`, `usage-tracker-card.tsx:136-150`.
- **Current:** one 30 s `setInterval` per row and per card, with independent phases.
- **Proposed:** a single `useNowMs()` hook backed by one module level interval (or a small zustand store) that ticks every 30 s, aligned to the minute so labels like "5m ago" update together, paused when the app is backgrounded or the dashboard unfocused, and refreshed immediately on resume. Keep the per-row `setTimeout` for the end of the finished pulse (`session-row.tsx:66-83`).
- **Savings:** JS wakeups from N+M per 30 s to 1 per 30 s, and zero in background.
- **Functionality:** preserved. Labels update at the same cadence; on resume they are updated immediately instead of up to 30 s later.

### P7 (Medium, S): Resume handling (both platforms, essential on iOS)

- **Where:** `src/app/_layout.tsx:38-60` or `StateSyncService`.
- **Current:** no `AppState` handling; stale UI on iOS until watchdog (4.2).
- **Proposed:** on `active`: if status is not OPEN, or the time since the last WS message exceeds one heartbeat interval, call a reconnect immediately (reset backoff) and rely on the desktop's `state` on connect; otherwise do nothing. On `background` on iOS, close the socket proactively and cancel reconnect timers so nothing fires as a burst on resume.
- **Savings:** avoids the watchdog burst and up to 75 s of stale state; avoids zombie sockets.
- **Functionality:** improved (fresher data on resume). No loss.

### P8 (Low, S): Avoid duplicate full-state fetches

- **Where:** `state-sync-service.ts:127-143`, `dashboard.tsx:107-114`.
- **Current:** HTTP `GET` state plus the `state` message the desktop sends on WS connect; pull-to-refresh reconnects a healthy socket.
- **Proposed:** skip the HTTP hydrate when the WS connects successfully (use HTTP only as a fallback after a WS failure, or for the "test connection" flow), and make pull-to-refresh call `refreshSessions` / `refreshTracker` over HTTP without tearing down an OPEN socket.
- **Savings:** one fewer full payload per connect and per pull-to-refresh; no socket churn.
- **Functionality:** preserved. Keep the HTTP path for the 401 detection it provides, if the UI depends on it.

### P9 (Low, M): Battery aware mode (optional)

- **Where:** new; `constant.ts` for thresholds.
- **Proposed:** with `expo-battery` (new dependency), when low power mode / battery saver is on: disable looping pulses (static colors), use the long background reconnect cap even in foreground, and optionally ask the desktop for a slower sessions push rate if P1 desktop side is implemented.
- **Savings:** small in absolute terms; respects user intent.
- **Functionality:** trade-off: less animation in low power mode, which matches platform conventions.

### P10 (Low, S): Allocation cleanups

- Hoist `new ZaiPeakUtil()` / `new UsageStalenessUtil()` to module level (`usage-tracker-card.tsx:152, 157`, `zai-peak-banner.tsx:40`).
- Verify `themeUtil.resolvePalette` returns stable references so React Compiler can memoise `createStyles` (3.4); otherwise memoise styles per scheme at module level.
- Stop the finished wave when decay reaches 0 (2.3), for example with a `withTiming` callback.

---

## 6. Phased plan and measurement

### Phase 0: Baseline (S)

Record each scenario for 10 minutes, before any change:

- A: dashboard open, screen on, 2 trackers, 0 sessions.
- B: dashboard open, 2 BUSY + 1 WAITING session.
- C: Android, app backgrounded, screen off, desktop reachable, 3 sessions.
- D: Android, app backgrounded, screen off, laptop asleep.
- E: iOS, background for 5 minutes then resume (time to fresh data).

Tools:

- **Android Studio Profiler:** Energy profiler (CPU/network/wake lock estimates; on newer Studio versions use the Power Profiler on Pixel devices with ODPM) and CPU profiler (system trace to see `mqt_js` and UI thread wakeups, Choreographer frames). `adb shell dumpsys batterystats --reset` before and `adb shell dumpsys batterystats com.usagepulse.mobile` after, plus `adb shell dumpsys gfxinfo com.usagepulse.mobile` for frame counts in scenarios A/B.
- **Xcode Instruments:** Energy Log and Time Profiler on a device; Core Animation / Animation Hitches to count frames committed on an idle dashboard.
- **RN Perf Monitor** (dev menu): UI and JS FPS, to see whether the UI thread ever idles.
- **React DevTools Profiler:** commits per minute and per-commit duration for DashboardScreen and SessionRow in scenarios A/B (expect roughly 24 commits per minute from snapshots alone today).
- **Simple counters:** temporary dev-only counters for WS messages, store writes, reconnect attempts per hour.

### Phase 1: Quick wins (1 to 2 days)

P4 (selectors, heartbeat, status dedupe), P1 mobile side (snapshot dedupe), P5.2 (refresh bar), P6 (shared clock), P10. Re-measure A, B, C. Expected: commits per minute in A/B fall from about 24 plus tickers to near zero on stable data; UI thread idle in A.

### Phase 2: Lifecycle (2 to 3 days)

P2 (background rendering off), P7 (resume), P5.1/5.3 (pause animations when not visible, reduced motion). Re-measure C and E.

### Phase 3: Connectivity and power policy (2 to 4 days)

P3 (background backoff, dormant mode, NetInfo, optional service stop), P8, P9, and P1 desktop side (change-only broadcast) coordinated with `usage-pulse`. Re-measure D. Expected: reconnect attempts per hour with the laptop asleep drop from about 120 to under 15.

Each phase keeps the existing contract tests (`*.contract.yaml`, for example `src/business/service/ws-client-service.contract.yaml` and `state-sync-service.contract.yaml`) green; P1, P3 and P4 change service behaviour and need new contract cases (unchanged snapshot returns same state, heartbeat no-op, backoff cap by app state, dormant transition).
