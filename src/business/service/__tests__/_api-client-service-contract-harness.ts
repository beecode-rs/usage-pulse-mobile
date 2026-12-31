import { vi } from 'vitest'

import { type ApiClientResult } from '@/business/model/api-client-model'
import { type ConnectionConfig } from '@/business/model/connection-config-model'
import { type MobileStateResponse } from '@/business/model/mobile-api-model'
import { ApiClientService } from '@/business/service/api-client-service'
import { type UsageWindowKindMapper } from '@/business/enum/usage-window-kind-mapper-enum'
import { constant } from '@/util/constant'

const fetchMock = vi.fn()

vi.stubGlobal('fetch', fetchMock)

const EMPTY_HISTORY_RESPONSE = { groupCount: 0, groupIndex: 0, samples: [] }

const recordCommandRequest = async (params: {
  config: ConnectionConfig
  sendCommand: (config: ConnectionConfig) => Promise<ApiClientResult<unknown>>
}) => {
  const { config, sendCommand } = params
  fetchMock.mockImplementation(() => {
    return Promise.resolve(new Response(JSON.stringify({ sessions: null, usage: { providers: [] } }), { status: 200 }))
  })

  const result = await sendCommand(config)
  const firstCall = fetchMock.mock.calls[0]
  const headers = firstCall?.[1]?.headers as Record<string, string> | undefined

  return {
    body: firstCall?.[1]?.body,
    hasAuthorizationHeader: headers?.Authorization === `Bearer ${config.token}`,
    hasJsonContentType: headers?.['content-type'] === 'application/json',
    method: firstCall?.[1]?.method,
    result,
    url: firstCall?.[0],
  }
}

const PENDING_RESULT = 'pending'

const recordRefreshSessionsTimeout = async (params: {
  config: ConnectionConfig
  timeoutMs: number
}): Promise<{ isPendingAtDefaultTimeout: boolean; result: ApiClientResult<MobileStateResponse> }> => {
  const { config, timeoutMs } = params
  vi.useFakeTimers()
  fetchMock.mockImplementation((_input: RequestInfo | URL, init?: RequestInit) => {
    return new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        reject(new DOMException('The operation was aborted.', 'AbortError'))
      })
    })
  })

  try {
    const resultPromise = new ApiClientService().refreshSessions({ config })
    await vi.advanceTimersByTimeAsync(constant.apiClient.timeoutMs)
    const isPendingAtDefaultTimeout =
      (await Promise.race([resultPromise, Promise.resolve(PENDING_RESULT)])) === PENDING_RESULT

    await vi.advanceTimersByTimeAsync(timeoutMs - constant.apiClient.timeoutMs)

    return { isPendingAtDefaultTimeout, result: await resultPromise }
  } finally {
    vi.useRealTimers()
  }
}

export const apiClientServiceContractHarness = {
  fetchHealthWhenInvalidResponse: async (params: { config: ConnectionConfig }) => {
    const { config } = params
    fetchMock.mockImplementation(() => {
      return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    })

    return await new ApiClientService().fetchHealth({ config })
  },

  fetchHealthWhenOk: async (params: { config: ConnectionConfig }) => {
    const { config } = params
    fetchMock.mockImplementation(() => {
      return Promise.resolve(new Response(JSON.stringify({ appVersion: '1.2.3', ok: true }), { status: 200 }))
    })

    return await new ApiClientService().fetchHealth({ config })
  },

  fetchHealthWhenUnauthorized: async (params: { config: ConnectionConfig }) => {
    const { config } = params
    fetchMock.mockImplementation(() => {
      return Promise.resolve(new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 }))
    })

    return await new ApiClientService().fetchHealth({ config })
  },

  fetchWhenNetworkError: async (params: { config: ConnectionConfig }) => {
    const { config } = params
    fetchMock.mockRejectedValue(new TypeError('Network request failed'))

    return await new ApiClientService().fetchHealth({ config })
  },

  fetchTrackerHistoryRequestWhenOk: async (params: {
    config: ConnectionConfig
    groupIndex: number
    trackerId: string
    windowKind: UsageWindowKindMapper
  }) => {
    const { config, groupIndex, trackerId, windowKind } = params
    fetchMock.mockImplementation(() => {
      return Promise.resolve(new Response(JSON.stringify(EMPTY_HISTORY_RESPONSE), { status: 200 }))
    })

    const result = await new ApiClientService().fetchTrackerHistory({ config, groupIndex, trackerId, windowKind })
    const firstCall = fetchMock.mock.calls[0]
    const headers = firstCall?.[1]?.headers as Record<string, string> | undefined

    return {
      body: firstCall?.[1]?.body,
      hasAuthorizationHeader: headers?.Authorization === `Bearer ${config.token}`,
      hasJsonContentType: headers?.['content-type'] === 'application/json',
      method: firstCall?.[1]?.method,
      result,
      url: firstCall?.[0],
    }
  },

  fetchTrackerHistoryWhenInvalidResponse: async (params: {
    config: ConnectionConfig
    groupIndex: number
    trackerId: string
    windowKind: UsageWindowKindMapper
  }) => {
    const { config, groupIndex, trackerId, windowKind } = params
    fetchMock.mockImplementation(() => {
      return Promise.resolve(
        new Response(JSON.stringify({ sessions: null, usage: { providers: [] } }), { status: 200 }),
      )
    })

    return await new ApiClientService().fetchTrackerHistory({ config, groupIndex, trackerId, windowKind })
  },

  fetchTrackerHistoryWhenUnauthorized: async (params: {
    config: ConnectionConfig
    groupIndex: number
    trackerId: string
    windowKind: UsageWindowKindMapper
  }) => {
    const { config, groupIndex, trackerId, windowKind } = params
    fetchMock.mockImplementation(() => {
      return Promise.resolve(new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 }))
    })

    return await new ApiClientService().fetchTrackerHistory({ config, groupIndex, trackerId, windowKind })
  },

  interruptSessionRequestWhenOk: async (params: { config: ConnectionConfig; hostId?: string; sessionId: string }) => {
    const { config, hostId, sessionId } = params

    return await recordCommandRequest({
      config,
      sendCommand: (commandConfig) => {
        return new ApiClientService().interruptSession({ config: commandConfig, hostId, sessionId })
      },
    })
  },

  interruptSessionWhenNotSupported: async (params: { config: ConnectionConfig; sessionId: string }) => {
    const { config, sessionId } = params
    fetchMock.mockImplementation(() => {
      return Promise.resolve(new Response(JSON.stringify({ error: 'not found' }), { status: 404 }))
    })

    return await new ApiClientService().interruptSession({ config, sessionId })
  },

  refreshSessionsRequestWhenOk: async (params: { config: ConnectionConfig }) => {
    const { config } = params

    return await recordCommandRequest({
      config,
      sendCommand: (commandConfig) => {
        return new ApiClientService().refreshSessions({ config: commandConfig })
      },
    })
  },

  refreshSessionsWhenTimedOut: async (params: { config: ConnectionConfig }) => {
    const { config } = params

    return await recordRefreshSessionsTimeout({ config, timeoutMs: constant.apiClient.sessionRefreshTimeoutMs })
  },

  refreshTrackerRequestWhenOk: async (params: { config: ConnectionConfig; trackerId: string }) => {
    const { config, trackerId } = params
    fetchMock.mockImplementation(() => {
      return Promise.resolve(
        new Response(JSON.stringify({ sessions: null, usage: { providers: [] } }), { status: 200 }),
      )
    })

    const result = await new ApiClientService().refreshTracker({ config, trackerId })
    const firstCall = fetchMock.mock.calls[0]
    const headers = firstCall?.[1]?.headers as Record<string, string> | undefined

    return {
      body: firstCall?.[1]?.body,
      hasAuthorizationHeader: headers?.Authorization === `Bearer ${config.token}`,
      hasJsonContentType: headers?.['content-type'] === 'application/json',
      method: firstCall?.[1]?.method,
      result,
      url: firstCall?.[0],
    }
  },

  refreshTrackerWhenInvalidResponse: async (params: { config: ConnectionConfig; trackerId: string }) => {
    const { config, trackerId } = params
    fetchMock.mockImplementation(() => {
      return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    })

    return await new ApiClientService().refreshTracker({ config, trackerId })
  },

  fetchWhenTimedOut: async (params: { config: ConnectionConfig }) => {
    const { config } = params
    vi.useFakeTimers()
    fetchMock.mockImplementation((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'))
        })
      })
    })

    try {
      const resultPromise = new ApiClientService().fetchHealth({ config })
      await vi.advanceTimersByTimeAsync(constant.apiClient.timeoutMs)

      return await resultPromise
    } finally {
      vi.useRealTimers()
    }
  },

  resolveApiBaseUrl: (params: { host: string; port: number }) => {
    const { host, port } = params

    return new ApiClientService().resolveApiBaseUrl({ host, port })
  },

  resolveWsUrl: (params: { host: string; port: number; token: string }) => {
    const { host, port, token } = params

    return new ApiClientService().resolveWsUrl({ host, port, token })
  },

  setTrackerPausedWhenOk: async (params: {
    config: ConnectionConfig
    isAutoRefreshPaused: boolean
    trackerId: string
  }) => {
    const { config, isAutoRefreshPaused, trackerId } = params
    fetchMock.mockImplementation(() => {
      return Promise.resolve(
        new Response(JSON.stringify({ sessions: null, usage: { providers: [] } }), { status: 200 }),
      )
    })

    return await new ApiClientService().setTrackerPaused({ config, isAutoRefreshPaused, trackerId })
  },

  setTrackerPausedWhenUnauthorized: async (params: {
    config: ConnectionConfig
    isAutoRefreshPaused: boolean
    trackerId: string
  }) => {
    const { config, isAutoRefreshPaused, trackerId } = params
    fetchMock.mockImplementation(() => {
      return Promise.resolve(new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 }))
    })

    return await new ApiClientService().setTrackerPaused({ config, isAutoRefreshPaused, trackerId })
  },

  triggerTrackerRequestWhenOk: async (params: { config: ConnectionConfig; trackerId: string }) => {
    const { config, trackerId } = params

    return await recordCommandRequest({
      config,
      sendCommand: (commandConfig) => {
        return new ApiClientService().triggerTracker({ config: commandConfig, trackerId })
      },
    })
  },

  triggerTrackerWhenNotSupported: async (params: { config: ConnectionConfig; trackerId: string }) => {
    const { config, trackerId } = params
    fetchMock.mockImplementation(() => {
      return Promise.resolve(new Response(JSON.stringify({ error: 'not found' }), { status: 404 }))
    })

    return await new ApiClientService().triggerTracker({ config, trackerId })
  },
}
