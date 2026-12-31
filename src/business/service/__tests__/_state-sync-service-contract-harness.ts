import { vi } from 'vitest'

import { ApiClientErrorMapper } from '@/business/enum/api-client-error-mapper-enum'
import { ProviderIdMapper } from '@/business/enum/provider-id-mapper-enum'
import { SessionProviderMapper } from '@/business/enum/session-provider-mapper-enum'
import { SessionStatusMapper } from '@/business/enum/session-status-mapper-enum'
import { UsageActivityStatus } from '@/business/enum/usage-activity-status-enum'
import { WsConnectionStatus } from '@/business/enum/ws-connection-status-enum'
import { type ApiClientResult } from '@/business/model/api-client-model'
import { type AppStateModel } from '@/business/model/app-state-model'
import {
  type MobileSessionFinishedMessage,
  type MobileSessionWaitingMessage,
  type MobileStateResponse,
  type MobileUsageWarningMessage,
  type MobileWsMessage,
  UsageWarningReason,
} from '@/business/model/mobile-api-model'
import { type UsageHistoryGroupDetailModel } from '@/business/model/usage-history-model'
import { UsageWindowKindMapper } from '@/business/enum/usage-window-kind-mapper-enum'
import { StateSyncService } from '@/business/service/state-sync-service'
import { useAppStateStore } from '@/business/store/app-state-store'

type SavedConfig = { host: string; port: number; token: string }

const commandMocks = vi.hoisted(() => {
  return {
    config: undefined as SavedConfig | undefined,
    healthRequestCount: 0,
    isForegroundRunning: false,
    isHealthy: true,
    pendingBackgroundStart: undefined as Promise<void> | undefined,
    pendingConfig: undefined as Promise<void> | undefined,
    pendingResponse: undefined as Promise<void> | undefined,
    connectedUrls: [] as string[],
    isWsFresh: false,
    fetchTrackerHistoryParams: [] as { groupIndex: number; trackerId: string; windowKind: UsageWindowKindMapper }[],
    historyResult: {
      data: { groupCount: 0, groupIndex: 0, samples: [] },
      success: true,
    } as ApiClientResult<UsageHistoryGroupDetailModel>,
    interruptSessionParams: [] as { hostId?: string; sessionId: string }[],
    refreshSessionsParams: [] as SavedConfig[],
    refreshTrackerParams: [] as { trackerId: string }[],
    reconnectCheckCount: 0,
    result: {
      data: { sessions: null, usage: { providers: [] } },
      success: true,
    } as ApiClientResult<MobileStateResponse>,
    setTrackerPausedParams: [] as { isAutoRefreshPaused: boolean; trackerId: string }[],
    triggerTrackerParams: [] as { trackerId: string }[],
    wsStatus: 'IDLE',
    wsStatusListeners: [] as ((status: string) => void)[],
  }
})

vi.mock('@/business/service/ws-client-service', () => {
  return {
    WsClientService: class {
      addMessageListener(): void {
        return
      }

      connect(params: { url: string }): void {
        commandMocks.connectedUrls.push(params.url)
      }

      disconnect(): void {
        return
      }

      getStatus(): string {
        return commandMocks.wsStatus
      }

      isConnectionFresh(): boolean {
        return commandMocks.isWsFresh
      }

      onStatusChange(params: { listener: (status: string) => void }): void {
        const { listener } = params
        commandMocks.wsStatusListeners.push(listener)
      }

      reconnectIfStale(): void {
        commandMocks.reconnectCheckCount += 1
      }
    },
  }
})

vi.mock('@/business/service/background-connection-service', () => {
  return {
    BackgroundConnectionService: class {
      async start(): Promise<void> {
        await commandMocks.pendingBackgroundStart
        commandMocks.isForegroundRunning = true
      }

      stop(): Promise<void> {
        commandMocks.isForegroundRunning = false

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

      interruptSession(params: { hostId?: string; sessionId: string }): Promise<typeof commandMocks.result> {
        const { hostId, sessionId } = params

        if (hostId === undefined) {
          commandMocks.interruptSessionParams.push({ sessionId })
        } else {
          commandMocks.interruptSessionParams.push({ hostId, sessionId })
        }

        return Promise.resolve(commandMocks.result)
      }

      fetchHealth(): Promise<{ success: boolean }> {
        commandMocks.healthRequestCount += 1

        return Promise.resolve({ success: commandMocks.isHealthy })
      }

      fetchTrackerHistory(params: {
        groupIndex: number
        trackerId: string
        windowKind: UsageWindowKindMapper
      }): Promise<typeof commandMocks.historyResult> {
        commandMocks.fetchTrackerHistoryParams.push(params)

        return Promise.resolve(commandMocks.historyResult)
      }

      async refreshSessions(params: { config: SavedConfig }): Promise<typeof commandMocks.result> {
        commandMocks.refreshSessionsParams.push(params.config)
        await commandMocks.pendingResponse

        return commandMocks.result
      }

      refreshTracker(params: { trackerId: string }): Promise<typeof commandMocks.result> {
        commandMocks.refreshTrackerParams.push(params)

        return Promise.resolve(commandMocks.result)
      }

      setTrackerPaused(params: {
        isAutoRefreshPaused: boolean
        trackerId: string
      }): Promise<typeof commandMocks.result> {
        commandMocks.setTrackerPausedParams.push(params)

        return Promise.resolve(commandMocks.result)
      }

      triggerTracker(params: { trackerId: string }): Promise<typeof commandMocks.result> {
        commandMocks.triggerTrackerParams.push(params)

        return Promise.resolve(commandMocks.result)
      }
    },
  }
})

vi.mock('@/business/service/connection-config-service', () => {
  return {
    connectionConfigService: {
      loadConfig: async () => {
        await commandMocks.pendingConfig

        return commandMocks.config
      },
    },
  }
})

const sessionFinishedMessage: MobileSessionFinishedMessage = {
  session: {
    cwd: '/tmp/project',
    kind: 'claude-code',
    name: 'builder',
    pid: 7,
    provider: SessionProviderMapper.CLAUDE_CODE,
    sessionId: 'session-7',
    startedAt: 111,
    status: SessionStatusMapper.IDLE,
  },
  type: 'session-finished',
}

const sessionWaitingMessage: MobileSessionWaitingMessage = {
  session: {
    cwd: '/tmp/project',
    kind: 'claude-code',
    name: 'builder',
    pid: 7,
    provider: SessionProviderMapper.CLAUDE_CODE,
    sessionId: 'session-7',
    startedAt: 111,
    status: SessionStatusMapper.WAITING,
  },
  type: 'session-waiting',
}

const usageWarningMessage: MobileUsageWarningMessage = {
  type: 'usage-warning',
  warning: {
    reason: UsageWarningReason.HIGH_USAGE,
    trackerId: 'tracker-b',
    trackerName: 'Tracker b',
    usedPercent: 90,
    windowLabel: '5h',
  },
}

const resetCommandMocks = (params: { config?: { host: string; port: number; token: string } }): void => {
  const { config } = params
  commandMocks.config = config
  commandMocks.connectedUrls = []
  commandMocks.healthRequestCount = 0
  commandMocks.isForegroundRunning = false
  commandMocks.isHealthy = true
  commandMocks.pendingBackgroundStart = undefined
  commandMocks.pendingConfig = undefined
  commandMocks.pendingResponse = undefined
  commandMocks.isWsFresh = false
  commandMocks.fetchTrackerHistoryParams = []
  commandMocks.historyResult = { data: { groupCount: 0, groupIndex: 0, samples: [] }, success: true }
  commandMocks.interruptSessionParams = []
  commandMocks.refreshSessionsParams = []
  commandMocks.refreshTrackerParams = []
  commandMocks.setTrackerPausedParams = []
  commandMocks.triggerTrackerParams = []
  commandMocks.reconnectCheckCount = 0
  commandMocks.wsStatus = WsConnectionStatus.IDLE
  commandMocks.wsStatusListeners = []
  commandMocks.result = {
    data: {
      sessions: null,
      usage: {
        providers: [
          {
            isAutoRefreshPaused: true,
            providerId: ProviderIdMapper.ZAI,
            status: UsageActivityStatus.OK,
            trackerId: 'tracker-zai',
            trackerName: 'z.ai',
            usage: [{ label: 'Weekly', usedPercent: 64 }],
          },
        ],
      },
    },
    success: true,
  }
}

const resetStore = (): void => {
  useAppStateStore.setState({
    connectionStatus: WsConnectionStatus.IDLE,
    dashboardIdleGroupAfterMs: undefined,
    finishedAtBySessionId: {},
    sessions: undefined,
    usage: undefined,
  })
}

const savedConfig: SavedConfig = { host: '192.168.1.10', port: 8787, token: 'pairing-token' }

const stuckWaitingSession: MobileSessionWaitingMessage['session'] = {
  cwd: '/repo/usage-pulse',
  kind: '',
  name: 'ralph: task-1-todo-skill',
  provider: SessionProviderMapper.OPENCODE,
  sessionId: 'ses_d756a814dffeIyptsHzYwcI08H',
  startedAt: 1_796_221_382_840,
  status: SessionStatusMapper.WAITING,
}

const runFetchTrackerHistoryScenario = async (params: {
  config?: SavedConfig
  groupIndex: number
  historyResult?: ApiClientResult<UsageHistoryGroupDetailModel>
  trackerId: string
  windowKind: UsageWindowKindMapper
}) => {
  const { config, groupIndex, historyResult, trackerId, windowKind } = params
  resetCommandMocks({ config })

  if (historyResult !== undefined) {
    commandMocks.historyResult = historyResult
  }

  resetStore()
  const resolvedDetail = await new StateSyncService().fetchTrackerHistory({ groupIndex, trackerId, windowKind })
  const { usage } = useAppStateStore.getState()

  return {
    fetchTrackerHistoryParams: commandMocks.fetchTrackerHistoryParams,
    isDetailResolved: resolvedDetail !== undefined,
    resolvedGroupCount: resolvedDetail?.groupCount ?? null,
    usage: usage ?? null,
  }
}

const runInterruptScenario = async (params: {
  commandResult?: ApiClientResult<MobileStateResponse>
  config?: SavedConfig
  hostId?: string
  sessionId: string
}) => {
  const { commandResult, config, hostId, sessionId } = params
  resetCommandMocks({ config })

  if (commandResult !== undefined) {
    commandMocks.result = commandResult
  }

  resetStore()
  const isInterrupted = await new StateSyncService().interruptSession({ hostId, sessionId })
  const { sessions, usage } = useAppStateStore.getState()

  return {
    interruptSessionParams: commandMocks.interruptSessionParams,
    isInterrupted,
    sessions: sessions ?? null,
    usage: usage ?? null,
  }
}

const runRefreshSessionsScenario = async (params: {
  commandResult?: ApiClientResult<MobileStateResponse>
  config?: SavedConfig
}) => {
  const { commandResult, config } = params
  resetCommandMocks({ config })
  commandMocks.result = commandResult ?? {
    data: {
      sessions: { fetchedAt: 333, sessions: [stuckWaitingSession], unreachableHosts: [] },
      usage: { providers: [] },
    },
    success: true,
  }

  resetStore()
  const resolvedSnapshot = await new StateSyncService().refreshSessions()
  const { sessions, usage } = useAppStateStore.getState()

  return {
    refreshSessionsParams: commandMocks.refreshSessionsParams,
    resolvedSessions: resolvedSnapshot ?? null,
    sessions: sessions ?? null,
    usage: usage ?? null,
  }
}

const runRefreshStateScenario = async (params: {
  commandResult?: ApiClientResult<MobileStateResponse>
  isHealthy?: boolean
  isWsFresh: boolean
}) => {
  const { commandResult, isHealthy, isWsFresh } = params
  resetCommandMocks({ config: savedConfig })
  commandMocks.isHealthy = isHealthy ?? true
  commandMocks.isWsFresh = isWsFresh
  commandMocks.result = commandResult ?? {
    data: {
      sessions: { fetchedAt: 333, sessions: [], unreachableHosts: [] },
      usage: { providers: [] },
    },
    success: true,
  }

  resetStore()
  await new StateSyncService().refreshState()
  const { sessions } = useAppStateStore.getState()

  return {
    connectCount: commandMocks.connectedUrls.length,
    healthRequestCount: commandMocks.healthRequestCount,
    refreshRequestCount: commandMocks.refreshSessionsParams.length,
    sessionsFetchedAt: sessions?.fetchedAt ?? null,
  }
}

const runTriggerScenario = async (params: {
  commandResult?: ApiClientResult<MobileStateResponse>
  config?: { host: string; port: number; token: string }
  trackerId: string
}) => {
  const { commandResult, config, trackerId } = params
  resetCommandMocks({ config })

  if (commandResult !== undefined) {
    commandMocks.result = commandResult
  }

  resetStore()
  await new StateSyncService().triggerTracker({ trackerId })
  const { usage } = useAppStateStore.getState()

  return { triggerTrackerParams: commandMocks.triggerTrackerParams, usage: usage ?? null }
}

const recordStoreWrites = (): { statuses: string[]; unsubscribe: () => void } => {
  const statuses: string[] = []
  const unsubscribe = useAppStateStore.subscribe((state) => {
    statuses.push(state.connectionStatus)
  })

  return { statuses, unsubscribe }
}

const emitWsStatus = (params: { status: WsConnectionStatus }): void => {
  const { status } = params
  commandMocks.wsStatus = status
  commandMocks.wsStatusListeners.forEach((listener) => {
    listener(status)
  })
}

const createGate = (): { open: () => void; promise: Promise<void> } => {
  const { promise, resolve } = Promise.withResolvers<void>()

  return {
    open: () => {
      resolve()
    },
    promise,
  }
}

const flushPendingWork = async (): Promise<void> => {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0)
  })
}

const interruptConnection = async (params: { interruption: string; service: StateSyncService }): Promise<void> => {
  const { interruption, service } = params

  switch (interruption) {
    case 'disconnect': {
      service.disconnect()

      return
    }
    case 'server-switch': {
      await service.syncBySavedConfig()

      return
    }
    default: {
      return
    }
  }
}

const buildSessionsMessage = (params: { errorMessage?: string; status?: SessionStatusMapper }): MobileWsMessage => {
  const { errorMessage, status } = params
  const sessions = status === undefined ? [] : [{ ...sessionFinishedMessage.session, status }]

  return { sessions: { errorMessage, fetchedAt: 1, sessions, unreachableHosts: [] }, type: 'sessions-snapshot' }
}

export const stateSyncContractHarness = {
  finishTimesInBackground: (params: { statuses: SessionStatusMapper[] }) => {
    const { statuses } = params
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(1_000)
      resetCommandMocks({})
      resetStore()
      const service = new StateSyncService()
      service.dispatchMessage({ message: buildSessionsMessage({ status: statuses[0] }) })
      service.setAppActivity({ isAppActive: false })
      statuses.slice(1).forEach((status) => {
        vi.setSystemTime(Date.now() + 1_000)
        service.dispatchMessage({ message: buildSessionsMessage({ status }) })
      })
      const heldFinishedAt = useAppStateStore.getState().finishedAtBySessionId
      vi.setSystemTime(Date.now() + 1_200_000)
      service.setAppActivity({ isAppActive: true })

      return { finishedAtBySessionId: useAppStateStore.getState().finishedAtBySessionId, heldFinishedAt }
    } finally {
      vi.useRealTimers()
    }
  },

  finishTimesAfterErrorSnapshot: (params: { errorMessage: string }) => {
    const { errorMessage } = params
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(1_000)
      resetCommandMocks({})
      resetStore()
      const service = new StateSyncService()
      service.dispatchMessage({ message: buildSessionsMessage({ status: SessionStatusMapper.BUSY }) })
      service.dispatchMessage({ message: buildSessionsMessage({ errorMessage }) })
      service.dispatchMessage({ message: { sessions: null, type: 'state', usage: { providers: [] } } })
      vi.setSystemTime(2_000)
      service.dispatchMessage({ message: buildSessionsMessage({ status: SessionStatusMapper.IDLE }) })
      const stamped = useAppStateStore.getState().finishedAtBySessionId
      vi.setSystemTime(3_000)
      service.dispatchMessage({ message: buildSessionsMessage({ errorMessage }) })

      return {
        finishedAtBySessionId: stamped,
        isKeptOnError: useAppStateStore.getState().finishedAtBySessionId === stamped,
      }
    } finally {
      vi.useRealTimers()
    }
  },

  fetchTrackerHistoryWhenDispatched: async (params: {
    groupIndex: number
    trackerId: string
    windowKind: UsageWindowKindMapper
  }) => {
    const { groupIndex, trackerId, windowKind } = params

    return await runFetchTrackerHistoryScenario({
      config: savedConfig,
      groupIndex,
      historyResult: {
        data: {
          group: { windowEndAt: 1_787_918_000_000, windowStartAt: 1_787_900_000_000 },
          groupCount: 3,
          groupIndex: 1,
          samples: [
            {
              fetchedAt: 1_787_900_000_000,
              usedPercent: 0,
              windowEndAt: 1_787_918_000_000,
              windowKind,
              windowStartAt: 1_787_900_000_000,
            },
          ],
        },
        success: true,
      },
      trackerId,
      windowKind,
    })
  },

  fetchTrackerHistoryWhenFailed: async (params: {
    groupIndex: number
    trackerId: string
    windowKind: UsageWindowKindMapper
  }) => {
    const { groupIndex, trackerId, windowKind } = params

    return await runFetchTrackerHistoryScenario({
      config: savedConfig,
      groupIndex,
      historyResult: { error: ApiClientErrorMapper.TIMEOUT, success: false },
      trackerId,
      windowKind,
    })
  },

  fetchTrackerHistoryWhenNoConfig: async (params: {
    groupIndex: number
    trackerId: string
    windowKind: UsageWindowKindMapper
  }) => {
    const { groupIndex, trackerId, windowKind } = params

    return await runFetchTrackerHistoryScenario({ groupIndex, trackerId, windowKind })
  },

  idleGroupThreshold: async (params: { source: string }) => {
    const { source } = params
    resetCommandMocks({ config: savedConfig })
    resetStore()
    const service = new StateSyncService()
    const response: MobileStateResponse = {
      dashboardIdleGroupAfterMs: 1_800_000,
      sessions: null,
      usage: { providers: [] },
    }

    switch (source) {
      case 'background': {
        service.setAppActivity({ isAppActive: false })
        service.dispatchMessage({ message: { ...response, type: 'state' } })
        service.setAppActivity({ isAppActive: true })
        break
      }
      case 'http': {
        commandMocks.result = { data: response, success: true }
        await service.refreshSessions()
        break
      }
      default: {
        service.dispatchMessage({ message: { ...response, type: 'state' } })
      }
    }

    const received = useAppStateStore.getState().dashboardIdleGroupAfterMs
    service.dispatchMessage({ message: buildSessionsMessage({ status: SessionStatusMapper.IDLE }) })
    service.dispatchMessage({ message: { type: 'usage-snapshot', usage: { providers: [] } } })
    const afterSnapshots = useAppStateStore.getState().dashboardIdleGroupAfterMs
    service.dispatchMessage({ message: { sessions: null, type: 'state', usage: { providers: [] } } })

    return {
      afterOlderDesktop: useAppStateStore.getState().dashboardIdleGroupAfterMs ?? null,
      afterSnapshots,
      received,
    }
  },

  responseAfterInterruption: async (params: { interruption: string }) => {
    const { interruption } = params
    resetCommandMocks({ config: savedConfig })
    resetStore()
    commandMocks.result = {
      data: { sessions: { fetchedAt: 333, sessions: [], unreachableHosts: [] }, usage: { providers: [] } },
      success: true,
    }
    const gate = createGate()
    commandMocks.pendingResponse = gate.promise
    const service = new StateSyncService()
    const request = service.refreshSessions()
    await flushPendingWork()
    await interruptConnection({ interruption, service })
    gate.open()
    const snapshot = await request

    return {
      resolvedSessions: snapshot ?? null,
      sessionsFetchedAt: useAppStateStore.getState().sessions?.fetchedAt ?? null,
    }
  },

  refreshStateInterrupted: async (params: { interruption: string }) => {
    const { interruption } = params
    resetCommandMocks({ config: savedConfig })
    resetStore()
    commandMocks.isWsFresh = true
    commandMocks.result = { error: ApiClientErrorMapper.TIMEOUT, success: false }
    const gate = createGate()
    commandMocks.pendingResponse = gate.promise
    const service = new StateSyncService()
    const refresh = service.refreshState()
    await flushPendingWork()
    await interruptConnection({ interruption, service })
    gate.open()
    await refresh

    return { connectCount: commandMocks.connectedUrls.length }
  },

  syncInterrupted: async (params: { interruption: string; pendingStep: string }) => {
    const { interruption, pendingStep } = params
    resetCommandMocks({ config: savedConfig })
    resetStore()
    const gate = createGate()
    if (pendingStep === 'config') {
      commandMocks.pendingConfig = gate.promise
    } else {
      commandMocks.pendingBackgroundStart = gate.promise
    }
    const service = new StateSyncService()
    const sync = service.syncBySavedConfig()
    await flushPendingWork()
    commandMocks.pendingConfig = undefined
    commandMocks.pendingBackgroundStart = undefined
    await interruptConnection({ interruption, service })
    gate.open()
    await sync

    return {
      connectCount: commandMocks.connectedUrls.length,
      isForegroundRunning: commandMocks.isForegroundRunning,
    }
  },

  refreshStateWhenUnreachable: async () => {
    return await runRefreshStateScenario({ isHealthy: false, isWsFresh: true })
  },

  backgroundHoldsStateAndNotifiesAtOnce: (params: { messages: MobileWsMessage[] }) => {
    const { messages } = params
    resetCommandMocks({})
    resetStore()
    const service = new StateSyncService()
    const forwardedTypes: string[] = []
    service.addNotificationListener({
      listener: (message) => {
        forwardedTypes.push(message.type)
      },
    })
    const { statuses, unsubscribe } = recordStoreWrites()
    service.setAppActivity({ isAppActive: false })
    service.setAppActivity({ isAppActive: false })
    messages.forEach((message) => {
      service.dispatchMessage({ message })
    })
    service.dispatchMessage({ message: sessionFinishedMessage })
    const forwardedWhileInBackground = [...forwardedTypes]
    const writeCountInBackground = statuses.length
    service.setAppActivity({ isAppActive: true })
    service.setAppActivity({ isAppActive: true })
    unsubscribe()
    const { sessions } = useAppStateStore.getState()

    return {
      forwardedWhileInBackground,
      reconnectCheckCount: commandMocks.reconnectCheckCount,
      sessionsFetchedAt: sessions?.fetchedAt ?? null,
      writeCount: statuses.length,
      writeCountInBackground,
    }
  },

  resumeWithoutChange: (params: { messages: MobileWsMessage[] }) => {
    const { messages } = params
    resetCommandMocks({})
    resetStore()
    const service = new StateSyncService()
    messages.forEach((message) => {
      service.dispatchMessage({ message })
    })
    const { statuses, unsubscribe } = recordStoreWrites()
    service.setAppActivity({ isAppActive: false })
    messages.forEach((message) => {
      service.dispatchMessage({ message })
    })
    service.setAppActivity({ isAppActive: true })
    unsubscribe()

    return { writeCount: statuses.length }
  },

  resumeWithCurrentStatus: async () => {
    resetCommandMocks({ config: savedConfig })
    resetStore()
    const service = new StateSyncService()
    await service.syncBySavedConfig()
    emitWsStatus({ status: WsConnectionStatus.OPEN })
    const { statuses, unsubscribe } = recordStoreWrites()
    service.setAppActivity({ isAppActive: false })
    emitWsStatus({ status: WsConnectionStatus.CLOSED })
    await service.refreshSessions()
    emitWsStatus({ status: WsConnectionStatus.CONNECTING })
    const writeCountInBackground = statuses.length
    service.setAppActivity({ isAppActive: true })
    unsubscribe()

    return { statuses, writeCountInBackground }
  },

  dispatchAppliesToStoreAndForwardsNotifications: () => {
    const service = new StateSyncService()
    resetStore()
    const writtenStates: object[] = []
    const unsubscribe = useAppStateStore.subscribe((state) => {
      writtenStates.push(state)
    })
    const forwardedTypes: string[] = []
    service.addNotificationListener({
      listener: (message) => {
        forwardedTypes.push(message.type)
      },
    })
    service.dispatchMessage({ message: { at: 222, type: 'heartbeat' } })
    service.dispatchMessage({ message: sessionFinishedMessage })
    service.dispatchMessage({ message: sessionWaitingMessage })
    service.dispatchMessage({ message: usageWarningMessage })
    unsubscribe()
    const { connectionStatus, sessions, usage } = useAppStateStore.getState()

    return {
      connectionStatus,
      forwardedTypes,
      sessions: sessions ?? null,
      storeWriteCount: writtenStates.length,
      usage: usage ?? null,
    }
  },

  dispatchRepeatedMessages: (params: { messages: MobileWsMessage[] }) => {
    const { messages } = params
    const service = new StateSyncService()
    resetStore()
    const writes: string[] = []
    const unsubscribe = useAppStateStore.subscribe((nextState, previousState) => {
      const isSessionsReplaced = nextState.sessions !== previousState.sessions
      const isUsageReplaced = nextState.usage !== previousState.usage
      writes.push(`sessions:${isSessionsReplaced} usage:${isUsageReplaced}`)
    })
    messages.forEach((message) => {
      service.dispatchMessage({ message })
    })
    unsubscribe()

    return { writes }
  },

  interruptSessionWhenDispatched: async (params: { sessionId: string }) => {
    const { sessionId } = params

    return await runInterruptScenario({ config: savedConfig, sessionId })
  },

  interruptSessionWhenFailed: async (params: { sessionId: string }) => {
    const { sessionId } = params

    return await runInterruptScenario({
      commandResult: { error: ApiClientErrorMapper.INVALID_RESPONSE, success: false },
      config: savedConfig,
      sessionId,
    })
  },

  interruptSessionWhenNoConfig: async (params: { sessionId: string }) => {
    const { sessionId } = params

    return await runInterruptScenario({ sessionId })
  },

  interruptSessionWhenRemote: async (params: { hostId: string; sessionId: string }) => {
    const { hostId, sessionId } = params

    return await runInterruptScenario({ config: savedConfig, hostId, sessionId })
  },

  refreshSessionsWhenDispatched: async () => {
    return await runRefreshSessionsScenario({ config: savedConfig })
  },

  refreshSessionsWhenFailed: async () => {
    return await runRefreshSessionsScenario({
      commandResult: { error: ApiClientErrorMapper.TIMEOUT, success: false },
      config: savedConfig,
    })
  },

  refreshSessionsWhenNoConfig: async () => {
    return await runRefreshSessionsScenario({})
  },

  refreshStateWhenFailed: async () => {
    return await runRefreshStateScenario({
      commandResult: { error: ApiClientErrorMapper.TIMEOUT, success: false },
      isWsFresh: true,
    })
  },

  refreshStateWhenFresh: async () => {
    return await runRefreshStateScenario({ isWsFresh: true })
  },

  refreshStateWhenNotFresh: async () => {
    return await runRefreshStateScenario({ isWsFresh: false })
  },

  syncConnectsWithoutHttpRequest: async () => {
    resetCommandMocks({ config: savedConfig })
    resetStore()
    await new StateSyncService().syncBySavedConfig()
    const { usage } = useAppStateStore.getState()

    return {
      connectedUrls: commandMocks.connectedUrls,
      refreshRequestCount: commandMocks.refreshSessionsParams.length,
      usage: usage ?? null,
    }
  },

  refreshTrackerWhenDispatched: async (params: { trackerId: string }) => {
    const { trackerId } = params
    resetCommandMocks({ config: { host: '192.168.1.10', port: 8787, token: 'pairing-token' } })
    resetStore()
    await new StateSyncService().refreshTracker({ trackerId })
    const { usage } = useAppStateStore.getState()

    return {
      refreshTrackerParams: commandMocks.refreshTrackerParams,
      usage: usage ?? null,
    }
  },

  refreshTrackerWhenFailed: async (params: { trackerId: string }) => {
    const { trackerId } = params
    resetCommandMocks({ config: { host: '192.168.1.10', port: 8787, token: 'pairing-token' } })
    commandMocks.result = { error: ApiClientErrorMapper.NETWORK, success: false }
    resetStore()
    await new StateSyncService().refreshTracker({ trackerId })
    const { usage } = useAppStateStore.getState()

    return {
      refreshTrackerParams: commandMocks.refreshTrackerParams,
      usage: usage ?? null,
    }
  },

  refreshTrackerWhenNoConfig: async (params: { trackerId: string }) => {
    const { trackerId } = params
    resetCommandMocks({})
    resetStore()
    await new StateSyncService().refreshTracker({ trackerId })
    const { usage } = useAppStateStore.getState()

    return {
      refreshTrackerParams: commandMocks.refreshTrackerParams,
      usage: usage ?? null,
    }
  },

  resolveNextState: (params: { message: MobileWsMessage; state: AppStateModel }) => {
    const { message, state } = params

    return new StateSyncService().resolveNextState({ message, state })
  },

  resolveNextStateReferences: (params: { message: MobileWsMessage; state: AppStateModel }) => {
    const { message, state } = params
    const nextState = new StateSyncService().resolveNextState({ message, state })

    return {
      isSameSessions: nextState.sessions === state.sessions,
      isSameState: nextState === state,
      isSameUsage: nextState.usage === state.usage,
    }
  },

  setTrackerPausedWhenDispatched: async (params: { isAutoRefreshPaused: boolean; trackerId: string }) => {
    const { isAutoRefreshPaused, trackerId } = params
    resetCommandMocks({ config: { host: '192.168.1.10', port: 8787, token: 'pairing-token' } })
    resetStore()
    await new StateSyncService().setTrackerPaused({ isAutoRefreshPaused, trackerId })
    const { usage } = useAppStateStore.getState()

    return {
      setTrackerPausedParams: commandMocks.setTrackerPausedParams,
      usage: usage ?? null,
    }
  },

  triggerTrackerWhenDispatched: async (params: { trackerId: string }) => {
    const { trackerId } = params

    return await runTriggerScenario({ config: savedConfig, trackerId })
  },

  triggerTrackerWhenFailed: async (params: { trackerId: string }) => {
    const { trackerId } = params

    return await runTriggerScenario({
      commandResult: { error: ApiClientErrorMapper.TIMEOUT, success: false },
      config: savedConfig,
      trackerId,
    })
  },

  triggerTrackerWhenNoConfig: async (params: { trackerId: string }) => {
    const { trackerId } = params

    return await runTriggerScenario({ trackerId })
  },
}
