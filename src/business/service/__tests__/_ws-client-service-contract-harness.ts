import { vi } from 'vitest'

import { WsClientService, resolveNextReconnectDelayMs } from '@/business/service/ws-client-service'
import { constant } from '@/util/constant'

class FakeWebSocket {
  static created: FakeWebSocket[] = []
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  onmessage: ((event: { data: unknown }) => void) | null = null
  onopen: (() => void) | null = null
  readonly createdAt: number
  readonly url: string
  isClosed = false
  isCloseSilent = false

  constructor(url: string) {
    this.url = url
    this.createdAt = Date.now()
    FakeWebSocket.created.push(this)
  }

  close(): void {
    if (this.isClosed) {
      return
    }
    this.isClosed = true
    if (this.isCloseSilent) {
      return
    }
    this.onclose?.()
  }
}

vi.stubGlobal('WebSocket', FakeWebSocket)

const resetFakeSockets = (): void => {
  FakeWebSocket.created = []
}

const lastSocket = (): FakeWebSocket => {
  const socket = FakeWebSocket.created[FakeWebSocket.created.length - 1]
  if (socket === undefined) {
    throw new Error('no fake socket was created')
  }

  return socket
}

const closeLastSocket = (): void => {
  lastSocket().close()
}

const emitMessageOnLastSocket = (params: { data: unknown }): void => {
  const { data } = params
  lastSocket().onmessage?.({ data })
}

const openLastSocket = (): void => {
  lastSocket().onopen?.()
}

const advancePastAnyReconnectDelay = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(constant.wsClient.maxReconnectDelayMs + 1000)
}

const summarizeSockets = (): { isFirstSocketClosed: boolean; socketCount: number } => {
  return {
    isFirstSocketClosed: FakeWebSocket.created[0]?.isClosed ?? false,
    socketCount: FakeWebSocket.created.length,
  }
}

const runReconnectIfStaleScenario = async (params: {
  arrange: (params: { service: WsClientService }) => Promise<void>
  url: string
}) => {
  const { arrange, url } = params
  vi.useFakeTimers({ toFake: ['Date', 'clearTimeout', 'setTimeout'] })
  try {
    resetFakeSockets()
    const service = new WsClientService()
    service.connect({ url })
    openLastSocket()
    await arrange({ service })
    service.reconnectIfStale()
    const immediately = summarizeSockets()
    const status = service.getStatus()
    openLastSocket()
    await advancePastAnyReconnectDelay()
    const socketCountLater = FakeWebSocket.created.length
    service.disconnect()

    return { ...immediately, socketCountLater, status }
  } finally {
    vi.useRealTimers()
  }
}

const sessionPayload = {
  cwd: '/tmp/project',
  kind: 'claude-code',
  name: 'builder',
  sessionId: 'session-7',
  startedAt: 111,
  status: 'idle',
}

const lateMessages = [
  { session: sessionPayload, type: 'session-finished' },
  { session: sessionPayload, type: 'session-waiting' },
  {
    type: 'usage-warning',
    warning: { reason: 'high-usage', trackerId: 'tracker-b', trackerName: 'Tracker b' },
  },
  { sessions: { fetchedAt: 1, sessions: [], unreachableHosts: [] }, type: 'sessions-snapshot' },
  { sessions: null, type: 'state', usage: { providers: [] } },
  { type: 'usage-snapshot', usage: { providers: [] } },
  { at: 123, type: 'heartbeat' },
]

const emitLateMessages = (params: { socket: FakeWebSocket }): void => {
  const { socket } = params
  lateMessages.forEach((message) => {
    socket.onmessage?.({ data: JSON.stringify(message) })
  })
}

const retireFirstSocket = async (params: { retiredBy: string; service: WsClientService }): Promise<void> => {
  const { retiredBy, service } = params

  switch (retiredBy) {
    case 'watchdog': {
      await vi.advanceTimersByTimeAsync(constant.wsClient.watchdogTimeoutMs + constant.wsClient.reconnectBaseDelayMs)

      return
    }
    default: {
      await vi.advanceTimersByTimeAsync(constant.wsClient.resumeStaleAfterMs + 1)
      service.reconnectIfStale()
    }
  }
}

const endRetiredSocket = (params: { endedBy: string; service: WsClientService; socket: FakeWebSocket }): void => {
  const { endedBy, service, socket } = params

  switch (endedBy) {
    case 'close': {
      socket.onclose?.()

      return
    }
    case 'disconnect': {
      service.disconnect()

      return
    }
    case 'other-url': {
      service.connect({ url: 'ws://192.168.1.20:8787/ws' })

      return
    }
    case 'same-url': {
      service.connect({ url: socket.url })

      return
    }
    default: {
      return
    }
  }
}

export const wsClientServiceContractHarness = {
  lateMessagesOnRetiredSocket: async (params: { endedBy: string; retiredBy: string; url: string }) => {
    const { endedBy, retiredBy, url } = params
    vi.useFakeTimers({ toFake: ['Date', 'clearTimeout', 'setTimeout'] })
    try {
      resetFakeSockets()
      const service = new WsClientService()
      const receivedTypes: string[] = []
      const statuses: string[] = []
      service.addMessageListener({
        listener: (message) => {
          receivedTypes.push(message.type)
        },
      })
      service.connect({ url })
      const retiredSocket = lastSocket()
      retiredSocket.isCloseSilent = true
      openLastSocket()
      await retireFirstSocket({ retiredBy, service })
      endRetiredSocket({ endedBy, service, socket: retiredSocket })
      service.onStatusChange({
        listener: (status) => {
          statuses.push(status)
        },
      })
      emitLateMessages({ socket: retiredSocket })
      retiredSocket.onopen?.()
      retiredSocket.onerror?.()
      const isFresh = service.isConnectionFresh()
      service.disconnect()
      const statusCount = statuses.filter((status) => {
        return status !== 'IDLE'
      }).length

      return { isFresh, receivedTypes, statusCount }
    } finally {
      vi.useRealTimers()
    }
  },

  lateMessagesKeepWatchdog: async (params: { url: string }) => {
    const { url } = params
    vi.useFakeTimers({ toFake: ['Date', 'clearTimeout', 'setTimeout'] })
    try {
      resetFakeSockets()
      const service = new WsClientService()
      service.connect({ url })
      const retiredSocket = lastSocket()
      retiredSocket.isCloseSilent = true
      openLastSocket()
      await retireFirstSocket({ retiredBy: 'reconnectIfStale', service })
      openLastSocket()
      const liveSocket = lastSocket()
      await vi.advanceTimersByTimeAsync(constant.wsClient.watchdogTimeoutMs - 1)
      emitLateMessages({ socket: retiredSocket })
      const isFresh = service.isConnectionFresh()
      await vi.advanceTimersByTimeAsync(1)
      const isLiveSocketClosed = liveSocket.isClosed
      service.disconnect()

      return { isFresh, isLiveSocketClosed }
    } finally {
      vi.useRealTimers()
    }
  },

  reconnectIfStaleWhileConnecting: async (params: { url: string }) => {
    const { url } = params
    vi.useFakeTimers({ toFake: ['Date', 'clearTimeout', 'setTimeout'] })
    try {
      resetFakeSockets()
      const service = new WsClientService()
      service.connect({ url })
      service.reconnectIfStale()
      openLastSocket()
      await vi.advanceTimersByTimeAsync(constant.wsClient.maxReconnectDelayMs)
      const liveSocketCount = FakeWebSocket.created.filter((socket) => {
        return !socket.isClosed
      }).length
      const socketCount = FakeWebSocket.created.length
      service.disconnect()

      return { liveSocketCount, socketCount }
    } finally {
      vi.useRealTimers()
    }
  },

  reconnectIfStaleAfterDisconnect: async (params: { url: string }) => {
    const { url } = params

    return await runReconnectIfStaleScenario({
      arrange: ({ service }) => {
        service.disconnect()

        return Promise.resolve()
      },
      url,
    })
  },

  reconnectIfStaleWhenClosed: async (params: { url: string }) => {
    const { url } = params

    return await runReconnectIfStaleScenario({
      arrange: () => {
        closeLastSocket()

        return Promise.resolve()
      },
      url,
    })
  },

  reconnectIfStaleWhenNeverConnected: () => {
    resetFakeSockets()
    new WsClientService().reconnectIfStale()

    return { socketCount: FakeWebSocket.created.length }
  },

  reconnectIfStaleWhenSilentFor: async (params: { silentMs: number; url: string }) => {
    const { silentMs, url } = params

    return await runReconnectIfStaleScenario({
      arrange: async () => {
        await vi.advanceTimersByTimeAsync(silentMs)
      },
      url,
    })
  },

  deliversValidMessagesAndIgnoresInvalid: (params: { url: string }) => {
    const { url } = params
    vi.useFakeTimers({ toFake: ['Date', 'clearTimeout', 'setTimeout'] })
    try {
      resetFakeSockets()
      const service = new WsClientService()
      const receivedTypes: string[] = []
      service.addMessageListener({
        listener: (message) => {
          receivedTypes.push(message.type)
        },
      })
      service.connect({ url })
      openLastSocket()
      emitMessageOnLastSocket({ data: JSON.stringify({ at: 123, type: 'heartbeat' }) })
      emitMessageOnLastSocket({ data: JSON.stringify({ session: {}, type: 'session-finished' }) })
      emitMessageOnLastSocket({ data: 'not-json' })
      service.disconnect()

      return { receivedTypes }
    } finally {
      vi.useRealTimers()
    }
  },

  disconnectCancelsPendingReconnect: async (params: { url: string }) => {
    const { url } = params
    vi.useFakeTimers({ toFake: ['Date', 'clearTimeout', 'setTimeout'] })
    try {
      resetFakeSockets()
      const service = new WsClientService()
      const statuses: string[] = []
      service.onStatusChange({
        listener: (status) => {
          statuses.push(status)
        },
      })
      service.connect({ url })
      openLastSocket()
      closeLastSocket()
      service.disconnect()
      await advancePastAnyReconnectDelay()

      return { socketCount: FakeWebSocket.created.length, statuses }
    } finally {
      vi.useRealTimers()
    }
  },

  errorThenCloseEmitsClosedOnce: (params: { url: string }) => {
    const { url } = params
    vi.useFakeTimers({ toFake: ['Date', 'clearTimeout', 'setTimeout'] })
    try {
      resetFakeSockets()
      const service = new WsClientService()
      const statuses: string[] = []
      service.onStatusChange({
        listener: (status) => {
          statuses.push(status)
        },
      })
      service.connect({ url })
      openLastSocket()
      lastSocket().onerror?.()
      lastSocket().onclose?.()
      service.disconnect()

      return { statuses }
    } finally {
      vi.useRealTimers()
    }
  },

  reconnectBackoffSequenceAndResetOnOpen: async (params: { url: string }) => {
    const { url } = params
    vi.useFakeTimers({ toFake: ['Date', 'clearTimeout', 'setTimeout'] })
    try {
      resetFakeSockets()
      const service = new WsClientService()
      service.connect({ url })
      const delays: number[] = []
      const recordFailureDelay = async (): Promise<void> => {
        const closedAt = Date.now()
        closeLastSocket()
        await advancePastAnyReconnectDelay()
        delays.push(lastSocket().createdAt - closedAt)
      }
      await recordFailureDelay()
      await recordFailureDelay()
      await recordFailureDelay()
      await recordFailureDelay()
      await recordFailureDelay()
      await recordFailureDelay()
      openLastSocket()
      const resetClosedAt = Date.now()
      closeLastSocket()
      await advancePastAnyReconnectDelay()

      return {
        delayAfterReset: lastSocket().createdAt - resetClosedAt,
        delays,
      }
    } finally {
      vi.useRealTimers()
    }
  },

  resolveNextReconnectDelayMs: (params: { attemptCount: number }) => {
    const { attemptCount } = params

    return resolveNextReconnectDelayMs({ attemptCount })
  },

  watchdogReconnectsWithoutCloseEvent: async (params: { url: string }) => {
    const { url } = params
    vi.useFakeTimers({ toFake: ['Date', 'clearTimeout', 'setTimeout'] })
    try {
      resetFakeSockets()
      const service = new WsClientService()
      const statuses: string[] = []
      service.onStatusChange({
        listener: (status) => {
          statuses.push(status)
        },
      })
      service.connect({ url })
      const droppedSocket = lastSocket()
      droppedSocket.isCloseSilent = true
      openLastSocket()
      await vi.advanceTimersByTimeAsync(constant.wsClient.watchdogTimeoutMs)
      const statusAtExpiry = service.getStatus()
      await vi.advanceTimersByTimeAsync(constant.wsClient.reconnectBaseDelayMs)
      const socketCountAfterBaseDelay = FakeWebSocket.created.length
      openLastSocket()
      droppedSocket.onerror?.()
      droppedSocket.onclose?.()
      const statusAfterLateClose = service.getStatus()
      await advancePastAnyReconnectDelay()
      const socketCountLater = FakeWebSocket.created.length
      const statusesBeforeDisconnect = [...statuses]
      service.disconnect()

      return {
        isDroppedSocketClosed: droppedSocket.isClosed,
        socketCountAfterBaseDelay,
        socketCountLater,
        statusAfterLateClose,
        statusAtExpiry,
        statuses: statusesBeforeDisconnect,
      }
    } finally {
      vi.useRealTimers()
    }
  },

  watchdogClosesSilentConnection: async (params: { url: string }) => {
    const { url } = params
    vi.useFakeTimers({ toFake: ['Date', 'clearTimeout', 'setTimeout'] })
    try {
      resetFakeSockets()
      const service = new WsClientService()
      service.connect({ url })
      openLastSocket()
      await vi.advanceTimersByTimeAsync(constant.wsClient.watchdogTimeoutMs - 10000)
      emitMessageOnLastSocket({ data: JSON.stringify({ at: Date.now(), type: 'heartbeat' }) })
      await vi.advanceTimersByTimeAsync(constant.wsClient.watchdogTimeoutMs - 10000)
      const closedBeforeSilenceWindow = lastSocket().isClosed
      await vi.advanceTimersByTimeAsync(constant.wsClient.watchdogTimeoutMs)

      return {
        closedBeforeSilenceWindow,
        firstSocketClosedAfterWindow: FakeWebSocket.created[0]?.isClosed ?? false,
        socketCount: FakeWebSocket.created.length,
      }
    } finally {
      vi.useRealTimers()
    }
  },
}
