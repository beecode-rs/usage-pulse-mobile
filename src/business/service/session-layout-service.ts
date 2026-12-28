import { SessionStatusMapper } from '@/business/enum/session-status-mapper-enum'
import {
  type SessionDashboardLayout,
  type SessionGroup,
  type SessionLayoutItem,
} from '@/business/model/session-layout-model'
import { type SessionInfo } from '@/business/model/session-model'
import { sessionPresentationUtil } from '@/util/session-presentation-util'
import { timeUntilUtil } from '@/util/time-until-util'

export const sessionLayoutService = {
  isSessionActive: (params: { session: SessionInfo }): boolean => {
    const { session } = params

    return session.status === SessionStatusMapper.BUSY || session.status === SessionStatusMapper.WAITING
  },

  resolveDashboardIdleGroupSummary: (params: { count: number; idleGroupAfterMs: number }): string => {
    const { count, idleGroupAfterMs } = params
    const countLabel = `${String(count)} ${sessionPresentationUtil.resolveSessionsWord({ total: count })}`

    if (idleGroupAfterMs === 0) {
      return `${countLabel} · all inactive sessions`
    }

    return `${countLabel} · inactive for ${timeUntilUtil.resolveTimeUntil({ nowMs: 0, resetAt: idleGroupAfterMs })} or more`
  },

  resolveDashboardLayout: (params: {
    idleGroupAfterMs: number
    nowMs: number
    sessions: SessionInfo[]
  }): SessionDashboardLayout => {
    const { idleGroupAfterMs, nowMs, sessions } = params
    const sortedSessions = [...sessions].sort((first, second) => {
      return (
        sessionLayoutService.resolveSessionActivityAt({ session: second }) -
        sessionLayoutService.resolveSessionActivityAt({ session: first })
      )
    })
    const idleGroupSessions = sortedSessions.filter((session) => {
      return (
        !sessionLayoutService.isSessionActive({ session }) &&
        nowMs - sessionLayoutService.resolveSessionActivityAt({ session }) >= idleGroupAfterMs
      )
    })

    return {
      idleGroupSessions,
      sessions: sortedSessions.filter((session) => {
        return !idleGroupSessions.includes(session)
      }),
    }
  },

  resolveRetainedGroupKeys: (params: { expandedGroupKeys: string[]; sessions: SessionInfo[] }): string[] => {
    const { expandedGroupKeys, sessions } = params
    const groupKeys = sessionLayoutService.resolveSessionLayout({ sessions }).flatMap((item) => {
      if (item.kind === 'session') {
        return []
      }

      return [item.group.key]
    })

    return expandedGroupKeys.filter((groupKey) => {
      return groupKeys.includes(groupKey)
    })
  },

  resolveSessionActivityAt: (params: { session: SessionInfo }): number => {
    const { session } = params

    return session.transcript?.lastActivityAt ?? session.startedAt
  },

  resolveSessionGroupKey: (params: { session: SessionInfo }): string => {
    const { session } = params

    return `${session.hostId ?? 'local'}:${session.cwd}`
  },

  resolveSessionGroupSummary: (params: { hiddenCount: number; sessions: SessionInfo[] }): string => {
    const { hiddenCount, sessions } = params
    const { busy, idle, total, unknown, waiting } = sessionPresentationUtil.resolveSummaryCounts({ sessions })
    const parts = [
      `${String(total)} ${sessionPresentationUtil.resolveSessionsWord({ total })}`,
      `${String(busy)} working`,
      `${String(waiting)} waiting`,
      `${String(idle)} idle`,
      ...(unknown > 0 ? [`${String(unknown)} unknown`] : []),
      ...(hiddenCount > 0 ? [`${String(hiddenCount)} hidden`] : []),
    ]

    return parts.join(' · ')
  },

  resolveSessionLayout: (params: { sessions: SessionInfo[] }): SessionLayoutItem[] => {
    const { sessions } = params
    const items = sessions.flatMap<SessionLayoutItem>((session) => {
      if (session.cwd === '') {
        return [{ kind: 'session', session }]
      }

      const key = sessionLayoutService.resolveSessionGroupKey({ session })
      const members = sessions.filter((candidate) => {
        return sessionLayoutService.resolveSessionGroupKey({ session: candidate }) === key
      })

      if (members.length === 1) {
        return [{ kind: 'session', session }]
      }

      if (members[0] !== session) {
        return []
      }

      const { cwd, hostId, hostLabel } = session

      return [
        {
          group: { cwd, hostId, hostLabel, key, sessions: sessionLayoutService.sortByActivity({ sessions: members }) },
          kind: 'group',
        },
      ]
    })

    return items
      .map((item) => {
        const itemSessions = item.kind === 'group' ? item.group.sessions : [item.session]
        const activityAt = Math.max(
          ...itemSessions.map((session) => {
            return sessionLayoutService.resolveSessionActivityAt({ session })
          }),
        )
        const isActive = itemSessions.some((session) => {
          return sessionLayoutService.isSessionActive({ session })
        })

        return { activityAt, isActive, item }
      })
      .sort((first, second) => {
        return Number(second.isActive) - Number(first.isActive) || second.activityAt - first.activityAt
      })
      .map(({ item }) => {
        return item
      })
  },

  resolveSessionsStatus: (params: { sessions: SessionInfo[] }): SessionStatusMapper => {
    const { sessions } = params
    const { busy, unknown, waiting } = sessionPresentationUtil.resolveSummaryCounts({ sessions })

    if (waiting > 0) {
      return SessionStatusMapper.WAITING
    }

    if (busy > 0) {
      return SessionStatusMapper.BUSY
    }

    if (unknown > 0) {
      return SessionStatusMapper.UNKNOWN
    }

    return SessionStatusMapper.IDLE
  },

  resolveVisibleGroupSessions: (params: { group: SessionGroup; isExpanded: boolean }): SessionInfo[] => {
    const { group, isExpanded } = params

    if (isExpanded) {
      return [...group.sessions]
    }

    const newestInactiveSession = group.sessions.find((session) => {
      return !sessionLayoutService.isSessionActive({ session })
    })

    return group.sessions.filter((session) => {
      return session === newestInactiveSession || sessionLayoutService.isSessionActive({ session })
    })
  },

  sortByActivity: (params: { sessions: SessionInfo[] }): SessionInfo[] => {
    const { sessions } = params

    return [...sessions].sort((first, second) => {
      return (
        Number(sessionLayoutService.isSessionActive({ session: second })) -
          Number(sessionLayoutService.isSessionActive({ session: first })) ||
        sessionLayoutService.resolveSessionActivityAt({ session: second }) -
          sessionLayoutService.resolveSessionActivityAt({ session: first })
      )
    })
  },
}
