import { type SessionInfo } from '@/business/model/session-model'

export type SessionRowsModel = {
  expandedSubagentSessionKeys: string[]
  refreshSession: (params: { session: SessionInfo }) => void
  refreshingSessionKeys: string[]
  toggleSubagents: (params: { key: string }) => void
}
