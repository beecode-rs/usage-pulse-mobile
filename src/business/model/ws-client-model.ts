import { type WsConnectionStatus } from '@/business/enum/ws-connection-status-enum'
import {
  type MobileSessionFinishedMessage,
  type MobileSessionWaitingMessage,
  type MobileUsageWarningMessage,
  type MobileWsMessage,
} from '@/business/model/mobile-api-model'

export type WsNotificationMessage =
  MobileSessionFinishedMessage | MobileSessionWaitingMessage | MobileUsageWarningMessage
export type WsMessageListener = (message: MobileWsMessage) => void
export type WsStatusListener = (status: WsConnectionStatus) => void
