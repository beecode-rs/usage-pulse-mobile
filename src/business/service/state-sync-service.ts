import { type ApiClientResult } from '@/business/model/api-client-model'
import { type AppStateModel } from '@/business/model/app-state-model'
import { type ConnectionConfig } from '@/business/model/connection-config-model'
import { type MobileStateResponse, type MobileWsMessage } from '@/business/model/mobile-api-model'
import { type SessionInfo, type SessionSnapshot } from '@/business/model/session-model'
import { type UsageHistoryGroupDetailModel } from '@/business/model/usage-history-model'
import { type UsageSnapshot } from '@/business/model/usage-model'
import { type WsNotificationMessage } from '@/business/model/ws-client-model'
import { UsageWindowKindMapper } from '@/business/enum/usage-window-kind-mapper-enum'
import { ApiClientService } from '@/business/service/api-client-service'
import { BackgroundConnectionService } from '@/business/service/background-connection-service'
import { connectionConfigService } from '@/business/service/connection-config-service'
import { notificationMessageService } from '@/business/service/notification-message-service'
import { WsClientService } from '@/business/service/ws-client-service'
import { useAppStateStore } from '@/business/store/app-state-store'
import { deepEqualUtil } from '@/util/deep-equal-util'
import { sessionFinishedPulseUtil } from '@/util/session-finished-pulse-util'

export type StateSyncNotificationListener = (message: WsNotificationMessage) => void

export class StateSyncService {
  protected _apiClient = new ApiClientService()
  protected _backgroundConnection = new BackgroundConnectionService()
  protected _baselineSessions: SessionInfo[] | undefined
  protected _connectionGeneration = 0
  protected _isDisconnectRequested = false
  protected _isListening = false
  protected _notificationListeners: StateSyncNotificationListener[] = []
  protected _pendingState: AppStateModel | undefined
  protected _wsClient = new WsClientService()

  addNotificationListener(params: { listener: StateSyncNotificationListener }): void {
    const { listener } = params
    this._notificationListeners = [...this._notificationListeners, listener]
  }

  disconnect(): void {
    this._connectionGeneration += 1
    this._isDisconnectRequested = true
    this._wsClient.disconnect()
    void this._backgroundConnection.stop()
  }

  dispatchMessage(params: { message: MobileWsMessage }): void {
    const { message } = params
    this._applyStateByMessage({ message })
    this._notifyNotificationListenersIfWorthy({ message })
  }

  removeNotificationListener(params: { listener: StateSyncNotificationListener }): void {
    const { listener } = params
    this._notificationListeners = this._notificationListeners.filter((existing) => {
      return existing !== listener
    })
  }

  setAppActivity(params: { isAppActive: boolean }): void {
    const { isAppActive } = params

    if (!isAppActive) {
      this._pendingState ??= this._fetchCurrentState()
      return
    }

    const pendingState = this._pendingState

    if (pendingState === undefined) {
      return
    }

    this._pendingState = undefined
    this._applyPendingState({ pendingState })
    this._wsClient.reconnectIfStale()
  }

  async fetchTrackerHistory(params: {
    groupIndex: number
    trackerId: string
    windowKind: UsageWindowKindMapper
  }): Promise<UsageHistoryGroupDetailModel | undefined> {
    const { groupIndex, trackerId, windowKind } = params
    const historyResult = await this._runCommandBySavedConfig({
      runCommand: (config) => {
        return this._apiClient.fetchTrackerHistory({ config, groupIndex, trackerId, windowKind })
      },
    })

    if (historyResult?.success !== true) {
      return undefined
    }

    return historyResult.data
  }

  async interruptSession(params: { hostId?: string; sessionId: string }): Promise<boolean> {
    const { hostId, sessionId } = params
    const stateResult = await this._runCommandBySavedConfig({
      runCommand: (config) => {
        return this._apiClient.interruptSession({ config, hostId, sessionId })
      },
    })

    return stateResult?.success ?? false
  }

  reconnectIfStale(): void {
    this._wsClient.reconnectIfStale()
  }

  async refreshState(): Promise<void> {
    const generation = this._connectionGeneration

    if (this._wsClient.isConnectionFresh()) {
      const snapshot = await this._refreshSessionsIfReachable()
      if (snapshot !== undefined) {
        return
      }
    }

    if (generation !== this._connectionGeneration) {
      return
    }

    await this.syncBySavedConfig()
  }

  async refreshSessions(): Promise<SessionSnapshot | undefined> {
    const stateResult = await this._sendCommandBySavedConfig({
      sendCommand: (config) => {
        return this._apiClient.refreshSessions({ config })
      },
    })

    if (stateResult?.success !== true) {
      return undefined
    }

    return stateResult.data.sessions ?? undefined
  }

  async refreshTracker(params: { trackerId: string }): Promise<void> {
    const { trackerId } = params
    await this._sendCommandBySavedConfig({
      sendCommand: (config) => {
        return this._apiClient.refreshTracker({ config, trackerId })
      },
    })
  }

  async setTrackerPaused(params: { isAutoRefreshPaused: boolean; trackerId: string }): Promise<void> {
    const { isAutoRefreshPaused, trackerId } = params
    await this._sendCommandBySavedConfig({
      sendCommand: (config) => {
        return this._apiClient.setTrackerPaused({ config, isAutoRefreshPaused, trackerId })
      },
    })
  }

  resolveNextState(params: { message: MobileWsMessage; state: AppStateModel }): AppStateModel {
    const { message, state } = params

    switch (message.type) {
      case 'heartbeat': {
        return state
      }
      case 'session-finished': {
        return state
      }
      case 'session-waiting': {
        return state
      }
      case 'sessions-snapshot': {
        return this._resolveStateBySnapshots({
          dashboardIdleGroupAfterMs: state.dashboardIdleGroupAfterMs,
          sessions: message.sessions,
          state,
          usage: state.usage,
        })
      }
      case 'state': {
        return this._resolveStateBySnapshots({
          dashboardIdleGroupAfterMs: message.dashboardIdleGroupAfterMs,
          sessions: message.sessions ?? undefined,
          state,
          usage: message.usage,
        })
      }
      case 'usage-snapshot': {
        return this._resolveStateBySnapshots({
          dashboardIdleGroupAfterMs: state.dashboardIdleGroupAfterMs,
          sessions: state.sessions,
          state,
          usage: message.usage,
        })
      }
      case 'usage-warning': {
        return state
      }
      default: {
        throw new Error('unsupported ws message type')
      }
    }
  }

  async syncBySavedConfig(): Promise<void> {
    this._ensureWsListeners()
    this._connectionGeneration += 1
    this._isDisconnectRequested = false
    const generation = this._connectionGeneration
    try {
      const config = await connectionConfigService.loadConfig()
      if (generation !== this._connectionGeneration) {
        return
      }
      if (config === undefined) {
        this.disconnect()
        return
      }
      await this._backgroundConnection.start()
      if (generation !== this._connectionGeneration) {
        await this._stopBackgroundConnectionIfDisconnected()
        return
      }
      this._wsClient.connect({
        url: this._apiClient.resolveWsUrl({ host: config.host, port: config.port, token: config.token }),
      })
    } catch {
      return
    }
  }

  async triggerTracker(params: { trackerId: string }): Promise<void> {
    const { trackerId } = params
    await this._runCommandBySavedConfig({
      runCommand: (config) => {
        return this._apiClient.triggerTracker({ config, trackerId })
      },
    })
  }

  protected _applyStateByMessage(params: { message: MobileWsMessage }): void {
    const { message } = params
    const currentState = this._fetchCurrentState()
    const resolvedState = this.resolveNextState({ message, state: currentState })

    if (resolvedState === currentState) {
      return
    }

    const nextState = this._resolveStateByFinishTimes({ state: resolvedState })

    if (this._pendingState !== undefined) {
      this._pendingState = nextState
      return
    }

    useAppStateStore.getState().applyNextState({ state: nextState })
  }

  protected _applyPendingState(params: { pendingState: AppStateModel }): void {
    const { pendingState } = params
    const storeState = this._fetchCurrentState()
    const snapshotState = this._resolveStateBySnapshots({
      dashboardIdleGroupAfterMs: pendingState.dashboardIdleGroupAfterMs,
      sessions: pendingState.sessions,
      state: storeState,
      usage: pendingState.usage,
    })
    const connectionStatus = this._wsClient.getStatus()
    const finishedAtBySessionId = this._resolveNextFinishTimes({
      current: storeState.finishedAtBySessionId,
      incoming: pendingState.finishedAtBySessionId,
    })
    const isUnchanged =
      snapshotState === storeState &&
      connectionStatus === storeState.connectionStatus &&
      finishedAtBySessionId === storeState.finishedAtBySessionId

    if (isUnchanged) {
      return
    }

    useAppStateStore.getState().applyNextState({
      state: { ...snapshotState, connectionStatus, finishedAtBySessionId },
    })
  }

  protected _ensureWsListeners(): void {
    if (this._isListening) {
      return
    }
    this._isListening = true
    this._wsClient.addMessageListener({
      listener: (message) => {
        this.dispatchMessage({ message })
      },
    })
    this._wsClient.onStatusChange({
      listener: (status) => {
        if (this._pendingState !== undefined) {
          return
        }
        useAppStateStore.getState().setConnectionStatus({ status })
      },
    })
  }

  protected _fetchCurrentState(): AppStateModel {
    if (this._pendingState !== undefined) {
      return this._pendingState
    }

    const { connectionStatus, dashboardIdleGroupAfterMs, finishedAtBySessionId, sessions, usage } =
      useAppStateStore.getState()

    return { connectionStatus, dashboardIdleGroupAfterMs, finishedAtBySessionId, sessions, usage }
  }

  protected _dispatchStateResult(params: { stateResult: ApiClientResult<MobileStateResponse> }): void {
    const { stateResult } = params

    if (!stateResult.success) {
      return
    }

    this.dispatchMessage({
      message: {
        dashboardIdleGroupAfterMs: stateResult.data.dashboardIdleGroupAfterMs,
        sessions: stateResult.data.sessions,
        type: 'state',
        usage: stateResult.data.usage,
      },
    })
  }

  protected async _refreshSessionsIfReachable(): Promise<SessionSnapshot | undefined> {
    const generation = this._connectionGeneration
    const healthResult = await this._runCommandBySavedConfig({
      runCommand: (config) => {
        return this._apiClient.fetchHealth({ config })
      },
    })

    if (healthResult?.success !== true || generation !== this._connectionGeneration) {
      return undefined
    }

    return this.refreshSessions()
  }

  protected _resolveNextFinishTimes(params: {
    current: Record<string, number>
    incoming: Record<string, number>
  }): Record<string, number> {
    const { current, incoming } = params

    if (deepEqualUtil.isEqual({ left: current, right: incoming })) {
      return current
    }

    return incoming
  }

  protected _resolveNextSessions(params: {
    current?: SessionSnapshot
    incoming?: SessionSnapshot
  }): SessionSnapshot | undefined {
    const { current, incoming } = params
    const isUnchanged = deepEqualUtil.isEqual({
      left: { ...current, fetchedAt: undefined },
      right: { ...incoming, fetchedAt: undefined },
    })

    if (isUnchanged) {
      return current
    }

    return incoming
  }

  protected _resolveNextUsage(params: {
    current?: UsageSnapshot
    incoming?: UsageSnapshot
  }): UsageSnapshot | undefined {
    const { current, incoming } = params

    if (deepEqualUtil.isEqual({ left: current, right: incoming })) {
      return current
    }

    return incoming
  }

  protected async _resolveSavedConfigIfExists(): Promise<ConnectionConfig | undefined> {
    try {
      return await connectionConfigService.loadConfig()
    } catch {
      return undefined
    }
  }

  protected _resolveStateByFinishTimes(params: { state: AppStateModel }): AppStateModel {
    const { state } = params
    const { sessions } = state

    if (sessions === undefined || (sessions.errorMessage ?? '') !== '') {
      return state
    }

    const previousSessions = this._baselineSessions
    this._baselineSessions = sessions.sessions
    const finishedAtBySessionId = sessionFinishedPulseUtil.resolveFinishedAtBySessionId({
      currentSessions: sessions.sessions,
      finishedAtBySessionId: state.finishedAtBySessionId,
      nowMs: Date.now(),
      previousSessions,
    })

    if (finishedAtBySessionId === state.finishedAtBySessionId) {
      return state
    }

    return { ...state, finishedAtBySessionId }
  }

  protected _resolveStateBySnapshots(params: {
    dashboardIdleGroupAfterMs?: number
    sessions?: SessionSnapshot
    state: AppStateModel
    usage?: UsageSnapshot
  }): AppStateModel {
    const { dashboardIdleGroupAfterMs, sessions, state, usage } = params
    const nextSessions = this._resolveNextSessions({ current: state.sessions, incoming: sessions })
    const nextUsage = this._resolveNextUsage({ current: state.usage, incoming: usage })

    const isUnchanged =
      dashboardIdleGroupAfterMs === state.dashboardIdleGroupAfterMs &&
      nextSessions === state.sessions &&
      nextUsage === state.usage

    if (isUnchanged) {
      return state
    }

    return { ...state, dashboardIdleGroupAfterMs, sessions: nextSessions, usage: nextUsage }
  }

  protected async _runCommandBySavedConfig<T>(params: {
    runCommand: (config: ConnectionConfig) => Promise<ApiClientResult<T>>
  }): Promise<ApiClientResult<T> | undefined> {
    const { runCommand } = params
    const config = await this._resolveSavedConfigIfExists()

    if (config === undefined) {
      return undefined
    }

    try {
      return await runCommand(config)
    } catch {
      return undefined
    }
  }

  protected async _sendCommandBySavedConfig(params: {
    sendCommand: (config: ConnectionConfig) => Promise<ApiClientResult<MobileStateResponse>>
  }): Promise<ApiClientResult<MobileStateResponse> | undefined> {
    const { sendCommand } = params
    const generation = this._connectionGeneration
    const stateResult = await this._runCommandBySavedConfig({ runCommand: sendCommand })

    if (stateResult === undefined || generation !== this._connectionGeneration) {
      return undefined
    }

    this._dispatchStateResult({ stateResult })

    return stateResult
  }

  protected _notifyNotificationListenersIfWorthy(params: { message: MobileWsMessage }): void {
    const { message } = params
    const notificationMessage = notificationMessageService.resolveNotificationMessageIfExists({ message })
    if (notificationMessage === undefined) {
      return
    }
    this._notificationListeners.forEach((listener) => {
      listener(notificationMessage)
    })
  }

  protected async _stopBackgroundConnectionIfDisconnected(): Promise<void> {
    if (!this._isDisconnectRequested) {
      return
    }
    await this._backgroundConnection.stop()
  }
}

let stateSyncServiceInstance: StateSyncService | undefined

export const stateSyncServiceSingleton = (): StateSyncService => {
  stateSyncServiceInstance ??= new StateSyncService()
  return stateSyncServiceInstance
}
