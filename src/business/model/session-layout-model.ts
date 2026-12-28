import { type SessionInfo } from '@/business/model/session-model'

export type SessionDashboardLayout = {
  idleGroupSessions: SessionInfo[]
  sessions: SessionInfo[]
}

export type SessionGroup = {
  cwd: string
  hostId?: string
  hostLabel?: string
  key: string
  sessions: SessionInfo[]
}

export type SessionLayoutItem = { group: SessionGroup; kind: 'group' } | { kind: 'session'; session: SessionInfo }
