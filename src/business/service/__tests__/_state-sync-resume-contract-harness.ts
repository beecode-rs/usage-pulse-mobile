import { vi } from 'vitest'

import { StateSyncService } from '@/business/service/state-sync-service'
import { constant } from '@/util/constant'

class FakeWebSocket {
  static created: FakeWebSocket[] = []
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  onmessage: ((event: { data: unknown }) => void) | null = null
  onopen: (() => void) | null = null

  constructor() {
    FakeWebSocket.created.push(this)
  }

  close(): void {
    return
  }
}

vi.stubGlobal('WebSocket', FakeWebSocket)

vi.mock('@/business/service/background-connection-service', () => {
  return {
    BackgroundConnectionService: class {
      start(): Promise<void> {
        return Promise.resolve()
      }

      stop(): Promise<void> {
        return Promise.resolve()
      }
    },
  }
})

vi.mock('@/business/service/api-client-service', () => {
  return {
    ApiClientService: class {
      resolveWsUrl(): string {
        return 'ws://192.168.1.10:8787/ws'
      }
    },
  }
})

vi.mock('@/business/service/connection-config-service', () => {
  return {
    connectionConfigService: {
      loadConfig: () => {
        return Promise.resolve({ host: '192.168.1.10', port: 8787, token: 'pairing-token' })
      },
    },
  }
})

export const stateSyncResumeContractHarness = {
  notifiesLateMessageAfterStaleResume: async (params: { sessionId: string }) => {
    const { sessionId } = params
    vi.useFakeTimers({ toFake: ['Date', 'clearTimeout', 'setTimeout'] })
    try {
      FakeWebSocket.created = []
      const service = new StateSyncService()
      const notifiedSessionIds: string[] = []
      service.addNotificationListener({
        listener: (message) => {
          if (message.type === 'session-finished') {
            notifiedSessionIds.push(message.session.sessionId)
          }
        },
      })
      await service.syncBySavedConfig()
      const oldSocket = FakeWebSocket.created[0]
      oldSocket?.onopen?.()
      service.setAppActivity({ isAppActive: false })
      vi.setSystemTime(Date.now() + constant.wsClient.resumeStaleAfterMs + 1)
      service.setAppActivity({ isAppActive: true })
      const socketCount = FakeWebSocket.created.length
      oldSocket?.onmessage?.({
        data: JSON.stringify({
          session: {
            cwd: '/tmp/project',
            kind: 'claude-code',
            name: 'builder',
            sessionId,
            startedAt: 111,
            status: 'idle',
          },
          type: 'session-finished',
        }),
      })
      service.disconnect()

      return { notifiedSessionIds, socketCount }
    } finally {
      vi.useRealTimers()
    }
  },
}
