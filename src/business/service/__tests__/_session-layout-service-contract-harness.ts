import { SessionProviderMapper } from '@/business/enum/session-provider-mapper-enum'
import { type SessionStatusMapper } from '@/business/enum/session-status-mapper-enum'
import { type SessionInfo } from '@/business/model/session-model'
import { sessionLayoutService } from '@/business/service/session-layout-service'

type SessionFixture = {
  cwd?: string
  hostId?: string
  id: string
  lastActivityAt?: number
  startedAt: number
  status: SessionStatusMapper
}

const buildSession = (fixture: SessionFixture): SessionInfo => {
  const { cwd, hostId, id, lastActivityAt, startedAt, status } = fixture
  const session: SessionInfo = {
    cwd: cwd ?? '/repo',
    hostId,
    hostLabel: hostId === undefined ? undefined : `ssh://${hostId}`,
    kind: '',
    name: id,
    provider: SessionProviderMapper.OPENCODE,
    sessionId: id,
    startedAt,
    status,
  }

  if (lastActivityAt === undefined) {
    return session
  }

  return {
    ...session,
    transcript: {
      aiTitle: '',
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
      gitBranch: '',
      inputTokens: 0,
      lastActivityAt,
      lastPrompt: '',
      model: '',
      outputTokens: 0,
      thinkingTokens: 0,
      userTurnsCount: 0,
      version: '',
    },
  }
}

const resolveIds = (params: { sessions: SessionInfo[] }): string => {
  const { sessions } = params

  return sessions
    .map((session) => {
      return session.sessionId
    })
    .join(' ')
}

const resolveLayoutLines = (params: { sessions: SessionInfo[] }): string[] => {
  const { sessions } = params

  return sessionLayoutService.resolveSessionLayout({ sessions }).map((item) => {
    if (item.kind === 'session') {
      return `session: ${item.session.sessionId}`
    }

    return `group ${item.group.key} (${item.group.hostLabel ?? 'local'}): ${resolveIds({ sessions: item.group.sessions })}`
  })
}

export const sessionLayoutServiceContractHarness = {
  resolveDashboardIdleGroupSummary: sessionLayoutService.resolveDashboardIdleGroupSummary,

  resolveDashboardLayout: (params: { idleGroupAfterMs: number; nowMs: number; sessions: SessionFixture[] }) => {
    const { idleGroupAfterMs, nowMs, sessions: fixtures } = params
    const sessions = fixtures.map(buildSession)
    const layout = sessionLayoutService.resolveDashboardLayout({ idleGroupAfterMs, nowMs, sessions })

    return {
      idleGroup: resolveIds({ sessions: layout.idleGroupSessions }),
      inputAfterCall: resolveIds({ sessions }),
      sessions: resolveIds({ sessions: layout.sessions }),
    }
  },

  resolveRetainedGroupKeys: (params: { expandedGroupKeys: string[]; sessions: SessionFixture[] }): string[] => {
    const { expandedGroupKeys, sessions } = params

    return sessionLayoutService.resolveRetainedGroupKeys({ expandedGroupKeys, sessions: sessions.map(buildSession) })
  },

  resolveSessionGroupSummary: (params: { hiddenCount: number; sessions: SessionFixture[] }): string => {
    const { hiddenCount, sessions } = params

    return sessionLayoutService.resolveSessionGroupSummary({ hiddenCount, sessions: sessions.map(buildSession) })
  },

  resolveSessionLayout: (params: { sessions: SessionFixture[] }) => {
    const { sessions: fixtures } = params
    const sessions = fixtures.map(buildSession)

    return [...resolveLayoutLines({ sessions }), `input: ${resolveIds({ sessions })}`]
  },

  resolveSessionsStatus: (params: { sessions: SessionFixture[] }): SessionStatusMapper => {
    const { sessions } = params

    return sessionLayoutService.resolveSessionsStatus({ sessions: sessions.map(buildSession) })
  },

  resolveVisibleGroupSessions: (params: { isExpanded: boolean; sessions: SessionFixture[] }): string => {
    const { isExpanded, sessions } = params

    return resolveIds({
      sessions: sessionLayoutService.resolveVisibleGroupSessions({
        group: { cwd: '/repo', key: 'local:/repo', sessions: sessions.map(buildSession) },
        isExpanded,
      }),
    })
  },
}
