import { type z } from 'zod'

import { ApiClientErrorMapper } from '@/business/enum/api-client-error-mapper-enum'
import { type ApiClientResult } from '@/business/model/api-client-model'
import { type ConnectionConfig } from '@/business/model/connection-config-model'
import {
  type MobileHealthResponse,
  type MobileStateResponse,
  type TrackerHistoryResponse,
} from '@/business/model/mobile-api-model'
import {
  mobileHealthResponseSchema,
  mobileStateResponseSchema,
  trackerHistoryResponseSchema,
} from '@/business/schema/mobile-api-schema'
import { UsageWindowKindMapper } from '@/business/enum/usage-window-kind-mapper-enum'
import { constant } from '@/util/constant'

export class ApiClientService {
  async fetchHealth(params: { config: ConnectionConfig }): Promise<ApiClientResult<MobileHealthResponse>> {
    const { config } = params

    return this._requestParsedByPath({ config, path: '/api/health', schema: mobileHealthResponseSchema })
  }

  async fetchTrackerHistory(params: {
    config: ConnectionConfig
    groupIndex: number
    trackerId: string
    windowKind: UsageWindowKindMapper
  }): Promise<ApiClientResult<TrackerHistoryResponse>> {
    const { config, groupIndex, trackerId, windowKind } = params

    return this._requestParsedByPath({
      body: { groupIndex, trackerId, windowKind },
      config,
      path: '/api/tracker/history',
      schema: trackerHistoryResponseSchema,
    })
  }

  async interruptSession(params: {
    config: ConnectionConfig
    hostId?: string
    sessionId: string
  }): Promise<ApiClientResult<MobileStateResponse>> {
    const { config, hostId, sessionId } = params

    return this._requestParsedByPath({
      body: { hostId, sessionId },
      config,
      path: '/api/session/interrupt',
      schema: mobileStateResponseSchema,
      timeoutMs: constant.apiClient.sessionInterruptTimeoutMs,
    })
  }

  async refreshSessions(params: { config: ConnectionConfig }): Promise<ApiClientResult<MobileStateResponse>> {
    const { config } = params

    return this._requestParsedByPath({
      body: {},
      config,
      path: '/api/session/refresh',
      schema: mobileStateResponseSchema,
      timeoutMs: constant.apiClient.sessionRefreshTimeoutMs,
    })
  }

  async refreshTracker(params: {
    config: ConnectionConfig
    trackerId: string
  }): Promise<ApiClientResult<MobileStateResponse>> {
    const { config, trackerId } = params

    return this._requestParsedByPath({
      body: { trackerId },
      config,
      path: '/api/tracker/refresh',
      schema: mobileStateResponseSchema,
    })
  }

  async setTrackerPaused(params: {
    config: ConnectionConfig
    isAutoRefreshPaused: boolean
    trackerId: string
  }): Promise<ApiClientResult<MobileStateResponse>> {
    const { config, isAutoRefreshPaused, trackerId } = params

    return this._requestParsedByPath({
      body: { isAutoRefreshPaused, trackerId },
      config,
      path: '/api/tracker/set-paused',
      schema: mobileStateResponseSchema,
    })
  }

  async triggerTracker(params: {
    config: ConnectionConfig
    trackerId: string
  }): Promise<ApiClientResult<MobileStateResponse>> {
    const { config, trackerId } = params

    return this._requestParsedByPath({
      body: { trackerId },
      config,
      path: '/api/tracker/trigger',
      schema: mobileStateResponseSchema,
    })
  }

  resolveApiBaseUrl(params: { host: string; port: number }): string {
    const { host, port } = params
    const normalizedHost = this._normalizeHost(host)

    return `http://${normalizedHost}:${port}`
  }

  resolveWsUrl(params: { host: string; port: number; token: string }): string {
    const { host, port, token } = params
    const normalizedHost = this._normalizeHost(host)

    return `ws://${normalizedHost}:${port}/ws?token=${encodeURIComponent(token)}`
  }

  protected _resolveRequestInit(params: { body?: object; token: string }): RequestInit {
    const { body, token } = params

    if (body === undefined) {
      return { headers: { Authorization: `Bearer ${token}` }, method: 'GET' }
    }

    return {
      body: JSON.stringify(body),
      headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      method: 'POST',
    }
  }

  protected async _requestParsedByPath<T>(params: {
    body?: object
    config: ConnectionConfig
    path: string
    schema: z.ZodType<T>
    timeoutMs?: number
  }): Promise<ApiClientResult<T>> {
    const { body, config, path, schema, timeoutMs = constant.apiClient.timeoutMs } = params
    const baseUrl = this.resolveApiBaseUrl({ host: config.host, port: config.port })
    const abortController = new AbortController()
    const abortTimeout = setTimeout(() => {
      abortController.abort()
    }, timeoutMs)

    try {
      const response = await fetch(`${baseUrl}${path}`, {
        ...this._resolveRequestInit({ body, token: config.token }),
        signal: abortController.signal,
      })

      if (response.status === 401) {
        return { error: ApiClientErrorMapper.UNAUTHORIZED, success: false }
      }

      return await this._parseResponseBySchema({ response, schema })
    } catch (error) {
      return { error: this._resolveFetchErrorKind(error), success: false }
    } finally {
      clearTimeout(abortTimeout)
    }
  }

  protected _normalizeHost(host: string): string {
    const hostWithoutScheme = host.replace(constant.apiClient.urlSchemeRegex, '')
    const hostWithoutTrailingSlash = hostWithoutScheme.replace(constant.apiClient.trailingSlashRegex, '')

    return hostWithoutTrailingSlash
  }

  protected async _parseResponseBySchema<T>(params: {
    response: Response
    schema: z.ZodType<T>
  }): Promise<ApiClientResult<T>> {
    const { response, schema } = params
    const parsed = schema.safeParse(await response.json())

    if (parsed.success) {
      return { data: parsed.data, success: true }
    }

    return { error: ApiClientErrorMapper.INVALID_RESPONSE, success: false }
  }

  protected _resolveFetchErrorKind(error: unknown): ApiClientErrorMapper {
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        return ApiClientErrorMapper.TIMEOUT
      }

      if (error.name === 'SyntaxError') {
        return ApiClientErrorMapper.INVALID_RESPONSE
      }
    }

    return ApiClientErrorMapper.NETWORK
  }
}
