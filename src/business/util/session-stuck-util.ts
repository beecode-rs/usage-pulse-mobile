import { SessionProviderMapper } from '@/business/enum/session-provider-mapper-enum'
import { SessionStatusMapper } from '@/business/enum/session-status-mapper-enum'
import { type SessionInfo } from '@/business/model/session-model'
import { constant } from '@/util/constant'
import { sessionPresentationUtil } from '@/util/session-presentation-util'
import { timeUntilUtil } from '@/util/time-until-util'

export class SessionStuckUtil {
  resolveInactivityMs(params: { nowMs: number; session: SessionInfo }): number | undefined {
    const { nowMs, session } = params
    const lastActivityAt = session.transcript?.lastActivityAt

    if (lastActivityAt === undefined) {
      return undefined
    }

    return Math.max(0, nowMs - lastActivityAt)
  }

  resolveStuckSession(params: { nowMs: number; session: SessionInfo | undefined }): SessionInfo | undefined {
    const { nowMs, session } = params

    if (session === undefined || !this._isStoppable({ session })) {
      return undefined
    }

    const inactivityMs = this.resolveInactivityMs({ nowMs, session })

    if (inactivityMs === undefined || inactivityMs < constant.sessionStuck.minInactivityMs) {
      return undefined
    }

    return session
  }

  resolveStopPromptMessage(params: { nowMs: number; session: SessionInfo }): string {
    const { nowMs, session } = params
    const sessionTitle = sessionPresentationUtil.resolveSessionTitleLabel({ session })
    const hostLabel = sessionPresentationUtil.resolveHostLabel({ session })
    const statusLabel = this._resolveStatusLabel({ status: session.status })
    const inactivityMs = this.resolveInactivityMs({ nowMs, session }) ?? 0
    const inactivityLabel = timeUntilUtil.resolveTimeUntil({ nowMs: nowMs - inactivityMs, resetAt: nowMs })

    return `${sessionTitle} on ${hostLabel} still shows ${statusLabel} but has had no activity for ${inactivityLabel}. Stop it where it runs? OpenCode interrupts the session: its current step is cancelled and a pending question is dismissed.`
  }

  protected _isStoppable(params: { session: SessionInfo }): boolean {
    const { session } = params
    const isActive = session.status === SessionStatusMapper.BUSY || session.status === SessionStatusMapper.WAITING

    return session.provider === SessionProviderMapper.OPENCODE && isActive
  }

  protected _resolveStatusLabel(params: { status: SessionStatusMapper }): string {
    const { status } = params

    switch (status) {
      case SessionStatusMapper.BUSY: {
        return 'working'
      }
      case SessionStatusMapper.WAITING: {
        return 'waiting for input'
      }
      default: {
        return status
      }
    }
  }
}
