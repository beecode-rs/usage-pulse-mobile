import { useCallback, useState } from 'react'
import { Alert } from 'react-native'

import { useExpandedSessionKeys } from '@/business/hook/use-expanded-session-keys'
import { type SessionInfo, type SessionSnapshot } from '@/business/model/session-model'
import { type SessionRowsModel } from '@/business/model/session-rows-model'
import { stateSyncServiceSingleton } from '@/business/service/state-sync-service'
import { SessionStuckUtil } from '@/business/util/session-stuck-util'
import { sessionPresentationUtil } from '@/util/session-presentation-util'

export const useSessionRows = (): SessionRowsModel => {
  const [refreshingSessionKeys, setRefreshingSessionKeys] = useState<string[]>([])
  const resolveRetainedKeys = useCallback((params: { keys: string[]; sessions: SessionInfo[] }): string[] => {
    const { keys, sessions } = params

    return sessionPresentationUtil.resolveRetainedSubagentKeys({ expandedSubagentSessionKeys: keys, sessions })
  }, [])
  const { expandedKeys, toggleKey } = useExpandedSessionKeys({ resolveRetainedKeys })

  const setSessionKeyRefreshing = (params: { isRefreshing: boolean; sessionKey: string }): void => {
    const { isRefreshing, sessionKey } = params

    setRefreshingSessionKeys((currentKeys) => {
      if (isRefreshing) {
        return [...currentKeys, sessionKey]
      }

      return currentKeys.filter((currentKey) => {
        return currentKey !== sessionKey
      })
    })
  }

  const refreshSession = (params: { session: SessionInfo }): void => {
    const { session } = params
    const sessionKey = sessionPresentationUtil.resolveSessionKey({ session })

    setSessionKeyRefreshing({ isRefreshing: true, sessionKey })
    void stateSyncServiceSingleton()
      .refreshSessions()
      .then((snapshot) => {
        offerStuckSession({ nowMs: Date.now(), session, snapshot })
      })
      .finally(() => {
        setSessionKeyRefreshing({ isRefreshing: false, sessionKey })
      })
  }

  const handleStopSession = async (params: { session: SessionInfo }): Promise<void> => {
    const { session } = params
    const sessionKey = sessionPresentationUtil.resolveSessionKey({ session })

    setSessionKeyRefreshing({ isRefreshing: true, sessionKey })

    try {
      const isInterrupted = await stateSyncServiceSingleton().interruptSession({
        hostId: session.hostId,
        sessionId: session.sessionId,
      })

      if (!isInterrupted) {
        Alert.alert(
          'Could not stop the session',
          'The desktop could not stop it. Try again, or stop it from the desktop.',
          [{ text: 'OK' }],
        )

        return
      }

      await stateSyncServiceSingleton().refreshSessions()
    } finally {
      setSessionKeyRefreshing({ isRefreshing: false, sessionKey })
    }
  }

  const showStopSessionAlert = (params: { nowMs: number; session: SessionInfo }): void => {
    const { nowMs, session } = params

    Alert.alert('Stop this session?', new SessionStuckUtil().resolveStopPromptMessage({ nowMs, session }), [
      { style: 'cancel', text: 'Cancel' },
      {
        onPress: () => {
          void handleStopSession({ session })
        },
        style: 'destructive',
        text: 'Stop session',
      },
    ])
  }

  const offerStuckSession = (params: {
    nowMs: number
    session: SessionInfo
    snapshot: SessionSnapshot | undefined
  }): void => {
    const { nowMs, session, snapshot } = params
    const refreshedSession = sessionPresentationUtil.findSessionByKey({
      session,
      sessions: snapshot?.sessions ?? [],
    })
    const stuckSession = new SessionStuckUtil().resolveStuckSession({ nowMs, session: refreshedSession })

    if (stuckSession === undefined) {
      return
    }

    showStopSessionAlert({ nowMs, session: stuckSession })
  }

  return {
    expandedSubagentSessionKeys: expandedKeys,
    refreshSession,
    refreshingSessionKeys,
    toggleSubagents: toggleKey,
  }
}
