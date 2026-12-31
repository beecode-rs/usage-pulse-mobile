import { type SessionInfo, type SessionSnapshot } from '@/business/model/session-model'
import { type UsageHistoryGroupDetailModel } from '@/business/model/usage-history-model'
import { type UsageSnapshot } from '@/business/model/usage-model'

export enum UsageWarningReason {
  HIGH_USAGE = 'high-usage',
  LIMIT_REACHED = 'limit-reached',
  PROVIDER_ERROR = 'provider-error',
  USAGE_RESET = 'usage-reset',
}

export type UsageWarning = {
  errorMessage?: string
  reason: UsageWarningReason
  trackerId: string
  trackerName: string
  usedPercent?: number
  windowLabel?: string
}

export type MobileStateMessage = {
  dashboardIdleGroupAfterMs?: number
  sessions: SessionSnapshot | null
  type: 'state'
  usage: UsageSnapshot
}

export type MobileUsageSnapshotMessage = {
  type: 'usage-snapshot'
  usage: UsageSnapshot
}

export type MobileSessionsSnapshotMessage = {
  sessions: SessionSnapshot
  type: 'sessions-snapshot'
}

export type MobileSessionFinishedMessage = {
  session: SessionInfo
  type: 'session-finished'
}

export type MobileSessionWaitingMessage = {
  session: SessionInfo
  type: 'session-waiting'
}

export type MobileUsageWarningMessage = {
  type: 'usage-warning'
  warning: UsageWarning
}

export type MobileHeartbeatMessage = {
  at: number
  type: 'heartbeat'
}

export type MobileWsMessage =
  | MobileHeartbeatMessage
  | MobileSessionFinishedMessage
  | MobileSessionWaitingMessage
  | MobileSessionsSnapshotMessage
  | MobileStateMessage
  | MobileUsageSnapshotMessage
  | MobileUsageWarningMessage

export type MobileHealthResponse = {
  appVersion: string
  ok: boolean
}

export type MobileStateResponse = {
  dashboardIdleGroupAfterMs?: number
  sessions: SessionSnapshot | null
  usage: UsageSnapshot
}

export type TrackerHistoryResponse = UsageHistoryGroupDetailModel
