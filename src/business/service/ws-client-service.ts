import { WsConnectionStatus } from '@/business/enum/ws-connection-status-enum'
import { type MobileWsMessage } from '@/business/model/mobile-api-model'
import { type WsMessageListener, type WsStatusListener } from '@/business/model/ws-client-model'
import { mobileWsMessageSchema } from '@/business/schema/mobile-api-schema'
import { notificationMessageService } from '@/business/service/notification-message-service'
import { constant } from '@/util/constant'

export const resolveNextReconnectDelayMs = (params: { attemptCount: number }): number => {
  const { attemptCount } = params

  return Math.min(constant.wsClient.reconnectBaseDelayMs * 2 ** attemptCount, constant.wsClient.maxReconnectDelayMs)
}

export class WsClientService {
  protected _isReconnectStopped = true
  protected _lastSignOfLifeAtMs = 0
  protected _messageListeners: WsMessageListener[] = []
  protected _reconnectAttemptCount = 0
  protected _reconnectTimeout: ReturnType<typeof setTimeout> | undefined
  protected _retiredSockets = new Set<WebSocket>()
  protected _socket: WebSocket | undefined
  protected _status = WsConnectionStatus.IDLE
  protected _statusListeners: WsStatusListener[] = []
  protected _url = ''
  protected _watchdogTimeout: ReturnType<typeof setTimeout> | undefined

  addMessageListener(params: { listener: WsMessageListener }): void {
    const { listener } = params
    this._messageListeners = [...this._messageListeners, listener]
  }

  connect(params: { url: string }): void {
    const { url } = params
    if (url !== this._url) {
      this._retiredSockets.clear()
    }
    this._url = url
    this._isReconnectStopped = false
    this._clearReconnectTimeout()
    this._closeSocket()
    this._openSocket()
  }

  disconnect(): void {
    this._isReconnectStopped = true
    this._clearReconnectTimeout()
    this._retiredSockets.clear()
    this._closeSocket()
    this._setStatus({ status: WsConnectionStatus.IDLE })
  }

  getStatus(): WsConnectionStatus {
    return this._status
  }

  isConnectionFresh(): boolean {
    if (this._status !== WsConnectionStatus.OPEN) {
      return false
    }

    return Date.now() - this._lastSignOfLifeAtMs <= constant.wsClient.resumeStaleAfterMs
  }

  onStatusChange(params: { listener: WsStatusListener }): { unsubscribe: () => void } {
    const { listener } = params
    this._statusListeners = [...this._statusListeners, listener]

    return {
      unsubscribe: () => {
        this._statusListeners = this._statusListeners.filter((existing) => existing !== listener)
      },
    }
  }

  reconnectIfStale(): void {
    if (this._isReconnectStopped || this.isConnectionFresh()) {
      return
    }
    this._reconnectAttemptCount = 0
    this._retireSocket()
    this.connect({ url: this._url })
  }

  removeMessageListener(params: { listener: WsMessageListener }): void {
    const { listener } = params
    this._messageListeners = this._messageListeners.filter((existing) => existing !== listener)
  }

  protected _clearReconnectTimeout(): void {
    if (this._reconnectTimeout === undefined) {
      return
    }
    clearTimeout(this._reconnectTimeout)
    this._reconnectTimeout = undefined
  }

  protected _clearWatchdog(): void {
    if (this._watchdogTimeout === undefined) {
      return
    }
    clearTimeout(this._watchdogTimeout)
    this._watchdogTimeout = undefined
  }

  protected _closeSocket(): void {
    const socket = this._socket
    if (socket === undefined) {
      return
    }
    this._socket = undefined
    this._clearWatchdog()
    socket.close()
  }

  protected _dropSilentSocket(): void {
    this._retireSocket()
    this._setStatus({ status: WsConnectionStatus.CLOSED })
    this._scheduleReconnect()
  }

  protected _notifyMessageListeners(params: { message: MobileWsMessage }): void {
    const { message } = params
    this._messageListeners.forEach((listener) => {
      listener(message)
    })
  }

  protected _notifyNotificationMessageIfExists(params: { rawData: unknown }): void {
    const { rawData } = params
    const message = this._parseMessageIfExists({ rawData })
    if (message === undefined) {
      return
    }
    const notificationMessage = notificationMessageService.resolveNotificationMessageIfExists({ message })
    if (notificationMessage === undefined) {
      return
    }
    this._notifyMessageListeners({ message: notificationMessage })
  }

  protected _notifyParsedMessage(params: { rawData: unknown }): void {
    const { rawData } = params
    const message = this._parseMessageIfExists({ rawData })
    if (message === undefined) {
      return
    }
    this._notifyMessageListeners({ message })
  }

  protected _openSocket(): void {
    this._setStatus({ status: WsConnectionStatus.CONNECTING })
    const socket = new WebSocket(this._url)
    this._socket = socket

    socket.onclose = () => {
      this._retiredSockets.delete(socket)
      if (this._socket !== socket) {
        return
      }
      this._socket = undefined
      this._clearWatchdog()
      this._setStatus({ status: WsConnectionStatus.CLOSED })
      this._scheduleReconnect()
    }

    socket.onerror = () => {
      if (this._socket !== socket) {
        return
      }
      this._setStatus({ status: WsConnectionStatus.CLOSED })
      this._scheduleReconnect()
    }

    socket.onmessage = (event) => {
      if (this._retiredSockets.has(socket)) {
        this._notifyNotificationMessageIfExists({ rawData: event.data })
        return
      }
      if (this._socket !== socket) {
        return
      }
      this._lastSignOfLifeAtMs = Date.now()
      this._resetWatchdog()
      this._notifyParsedMessage({ rawData: event.data })
    }

    socket.onopen = () => {
      if (this._socket !== socket) {
        return
      }
      this._reconnectAttemptCount = 0
      this._lastSignOfLifeAtMs = Date.now()
      this._setStatus({ status: WsConnectionStatus.OPEN })
      this._resetWatchdog()
    }
  }

  protected _parseJson(params: { rawData: unknown }): unknown {
    const { rawData } = params
    if (typeof rawData !== 'string') {
      return undefined
    }
    try {
      return JSON.parse(rawData) as unknown
    } catch {
      return undefined
    }
  }

  protected _parseMessageIfExists(params: { rawData: unknown }): MobileWsMessage | undefined {
    const { rawData } = params
    const parsedMessage = mobileWsMessageSchema.safeParse(this._parseJson({ rawData }))
    if (!parsedMessage.success) {
      return undefined
    }

    return parsedMessage.data
  }

  protected _resetWatchdog(): void {
    this._clearWatchdog()
    this._watchdogTimeout = setTimeout(() => {
      this._dropSilentSocket()
    }, constant.wsClient.watchdogTimeoutMs)
  }

  protected _retireSocket(): void {
    const socket = this._socket
    if (socket === undefined) {
      return
    }
    this._retiredSockets.add(socket)
    this._closeSocket()
  }

  protected _scheduleReconnect(): void {
    if (this._isReconnectStopped || this._reconnectTimeout !== undefined) {
      return
    }
    const delayMs = resolveNextReconnectDelayMs({ attemptCount: this._reconnectAttemptCount })
    this._reconnectAttemptCount = this._reconnectAttemptCount + 1
    this._reconnectTimeout = setTimeout(() => {
      this._reconnectTimeout = undefined
      this._openSocket()
    }, delayMs)
  }

  protected _setStatus(params: { status: WsConnectionStatus }): void {
    const { status } = params
    if (this._status === status) {
      return
    }
    this._status = status
    this._statusListeners.forEach((listener) => {
      listener(status)
    })
  }
}
