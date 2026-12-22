import { type SessionInfo } from '@/business/model/session-model'
import { sessionFinishedPulseUtil } from '@/util/session-finished-pulse-util'

export const sessionFinishedPulseReferenceContractHarness = {
  isInputReferenceKept: (params: {
    currentSessions: SessionInfo[]
    finishedAtBySessionId: Record<string, number>
    nowMs: number
    previousSessions?: SessionInfo[]
  }): boolean => {
    const { finishedAtBySessionId } = params

    return sessionFinishedPulseUtil.resolveFinishedAtBySessionId(params) === finishedAtBySessionId
  },
}
