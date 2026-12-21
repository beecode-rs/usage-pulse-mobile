import { SessionProviderMapper } from '@/business/enum/session-provider-mapper-enum'
import { SessionStatusMapper } from '@/business/enum/session-status-mapper-enum'
import { type SessionInfo, type SessionSubagentInfo } from '@/business/model/session-model'
import { type ThemePalette } from '@/business/model/theme-model'
import { timeUntilUtil } from '@/util/time-until-util'

export type SessionSummaryCounts = {
  busy: number
  idle: number
  remote: number
  subagents: number
  total: number
  unknown: number
  waiting: number
}

export const sessionPresentationUtil = {
  findSessionByKey: (params: { session: SessionInfo; sessions: SessionInfo[] }): SessionInfo | undefined => {
    const { session, sessions } = params
    const sessionKey = sessionPresentationUtil.resolveSessionKey({ session })

    return sessions.find((candidate) => {
      return sessionPresentationUtil.resolveSessionKey({ session: candidate }) === sessionKey
    })
  },

  resolveHostLabel: (params: { session: SessionInfo }): string => {
    const { session } = params
    if (session.hostLabel === undefined) {
      return 'this computer'
    }
    return session.hostLabel
  },

  resolveLastActivityLabel: (params: { lastActivityAt?: number; nowMs: number }): string => {
    const { lastActivityAt, nowMs } = params
    if (lastActivityAt === undefined) {
      return ''
    }
    const timeAgo = timeUntilUtil.resolveTimeUntil({ nowMs: lastActivityAt, resetAt: nowMs })
    if (timeAgo === '') {
      return ''
    }
    if (timeAgo === 'now') {
      return 'active now'
    }
    return `active ${timeAgo} ago`
  },

  resolveModelLabel: (params: { model: string }): string => {
    const { model } = params
    return model.replace(/-\d{8}$/, '')
  },

  resolveProjectLabel: (params: { cwd: string }): string => {
    const { cwd } = params
    const segments = cwd.split('/').filter((segment) => {
      return segment !== ''
    })
    const lastSegment = segments.at(-1)
    if (lastSegment === undefined) {
      return cwd
    }
    return lastSegment
  },

  resolveProviderLabel: (params: { provider: SessionProviderMapper }): string => {
    const { provider } = params
    switch (provider) {
      case SessionProviderMapper.CLAUDE_CODE: {
        return 'Claude Code'
      }
      case SessionProviderMapper.OPENCODE: {
        return 'OpenCode'
      }
      default: {
        return provider
      }
    }
  },

  resolveRetainedSubagentKeys: (params: {
    expandedSubagentSessionKeys: string[]
    sessions: SessionInfo[]
  }): string[] => {
    const { expandedSubagentSessionKeys, sessions } = params
    const stackedSessionKeys = new Set(
      sessions
        .filter((session) => {
          return (session.subagents ?? []).length > 0
        })
        .map((session) => {
          return sessionPresentationUtil.resolveSessionKey({ session })
        }),
    )

    return expandedSubagentSessionKeys.filter((sessionKey) => {
      return stackedSessionKeys.has(sessionKey)
    })
  },

  resolveSessionKey: (params: { session: SessionInfo }): string => {
    const { session } = params
    const hostId = session.hostId ?? 'local'

    if (session.pid === undefined) {
      return `${hostId}:${session.provider}:${session.sessionId}:x`
    }

    return `${hostId}:${session.provider}:${session.sessionId}:${String(session.pid)}`
  },

  resolveSessionTitle: (params: { session: SessionInfo }): string => {
    const { session } = params
    if (session.name !== '') {
      return session.name
    }
    if (session.transcript !== undefined && session.transcript.aiTitle !== '') {
      return session.transcript.aiTitle
    }
    if (session.cwd !== '') {
      return sessionPresentationUtil.resolveProjectLabel({ cwd: session.cwd })
    }
    return 'Unnamed session'
  },

  resolveSessionTitleLabel: (params: { session: SessionInfo }): string => {
    const { session } = params
    const title = sessionPresentationUtil.resolveSessionTitle({ session })
    const { name, suffix } = sessionPresentationUtil.resolveSessionTitleParts({ title })
    if (suffix === undefined) {
      return name
    }
    return `${name} (${suffix})`
  },

  resolveSessionTitleParts: (params: { title: string }): { name: string; suffix: string | undefined } => {
    const { title } = params
    const titleMatch = /^(.+)-(.+)$/.exec(title)
    const name = titleMatch?.[1]
    const suffix = titleMatch?.[2]
    if (name === undefined || suffix === undefined) {
      return { name: title, suffix: undefined }
    }
    return { name, suffix }
  },

  resolveSessionsWord: (params: { total: number }): string => {
    const { total } = params
    if (total === 1) {
      return 'session'
    }
    return 'sessions'
  },

  resolveStatusColor: (params: {
    isFinished?: boolean
    status: SessionStatusMapper
    theme: Pick<ThemePalette, 'sessionBusy' | 'sessionFinished' | 'sessionIdle' | 'sessionWaiting'>
  }): string => {
    const { isFinished, status, theme } = params
    switch (status) {
      case SessionStatusMapper.BUSY: {
        return theme.sessionBusy
      }
      case SessionStatusMapper.IDLE: {
        if (isFinished) {
          return theme.sessionFinished
        }
        return theme.sessionIdle
      }
      case SessionStatusMapper.WAITING: {
        return theme.sessionWaiting
      }
      default: {
        return theme.sessionIdle
      }
    }
  },

  resolveSubagentCountLabel: (params: { subagents: SessionSubagentInfo[] }): string => {
    const { subagents } = params
    const waitingCount = subagents.filter((subagent) => {
      return subagent.status === SessionStatusMapper.WAITING
    }).length
    const subagentsWord = sessionPresentationUtil.resolveSubagentsWord({ total: subagents.length })
    const baseLabel = `${String(subagents.length)} active ${subagentsWord}`

    if (waitingCount > 0) {
      return `${baseLabel} · ${String(waitingCount)} waiting`
    }

    return baseLabel
  },

  resolveSubagentsStatus: (params: { subagents: SessionSubagentInfo[] }): SessionStatusMapper => {
    const { subagents } = params
    const hasWaitingSubagent = subagents.some((subagent) => {
      return subagent.status === SessionStatusMapper.WAITING
    })

    if (hasWaitingSubagent) {
      return SessionStatusMapper.WAITING
    }

    return SessionStatusMapper.BUSY
  },

  resolveSubagentsWord: (params: { total: number }): string => {
    const { total } = params
    if (total === 1) {
      return 'subagent'
    }
    return 'subagents'
  },

  resolveSubagentTitle: (params: { subagent: SessionSubagentInfo }): string => {
    const { subagent } = params
    const name = subagent.name.trim()
    const agent = subagent.agent.trim()

    if (name !== '') {
      return name
    }

    if (agent !== '') {
      return agent
    }

    return 'Background subagent'
  },

  resolveSummaryCounts: (params: { sessions: SessionInfo[] }): SessionSummaryCounts => {
    const { sessions } = params
    return {
      busy: sessions.filter((session) => {
        return session.status === SessionStatusMapper.BUSY
      }).length,
      idle: sessions.filter((session) => {
        return session.status === SessionStatusMapper.IDLE
      }).length,
      remote: sessions.filter((session) => {
        return session.hostId !== undefined
      }).length,
      subagents: sessionPresentationUtil.resolveTotalSubagentCount({ sessions }),
      total: sessions.length,
      unknown: sessions.filter((session) => {
        return session.status === SessionStatusMapper.UNKNOWN
      }).length,
      waiting: sessions.filter((session) => {
        return session.status === SessionStatusMapper.WAITING
      }).length,
    }
  },

  resolveSummaryLine: (params: { counts: SessionSummaryCounts }): string => {
    const { counts } = params
    const summaryParts = [
      `${String(counts.total)} ${sessionPresentationUtil.resolveSessionsWord({ total: counts.total })}`,
      `${String(counts.busy)} working`,
      `${String(counts.waiting)} waiting`,
      `${String(counts.idle)} idle`,
    ]
    if (counts.unknown > 0) {
      summaryParts.push(`${String(counts.unknown)} unknown`)
    }
    if (counts.remote > 0) {
      summaryParts.push(`${String(counts.remote)} remote`)
    }
    if (counts.subagents > 0) {
      summaryParts.push(
        `${String(counts.subagents)} ${sessionPresentationUtil.resolveSubagentsWord({ total: counts.subagents })}`,
      )
    }
    return summaryParts.join(' · ')
  },

  resolveToggledSessionKey: (params: { key: string; keys: string[] }): string[] => {
    const { key, keys } = params

    if (keys.includes(key)) {
      return keys.filter((candidateKey) => {
        return candidateKey !== key
      })
    }

    return [...keys, key]
  },

  resolveTotalSubagentCount: (params: { sessions: SessionInfo[] }): number => {
    const { sessions } = params

    return sessions.reduce<number>((total, session) => {
      return total + (session.subagents ?? []).length
    }, 0)
  },

  resolveUptimeLabel: (params: { nowMs: number; startedAt: number }): string => {
    const { nowMs, startedAt } = params
    const duration = timeUntilUtil.resolveTimeUntil({ nowMs: startedAt, resetAt: nowMs })

    if (duration === '' || duration === 'now') {
      return 'up under 1m'
    }

    return `up ${duration}`
  },
}
