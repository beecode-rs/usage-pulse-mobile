import { useEffect, useState } from 'react'

import { type SessionInfo } from '@/business/model/session-model'
import { useAppStateStore } from '@/business/store/app-state-store'
import { sessionPresentationUtil } from '@/util/session-presentation-util'

export const useExpandedSessionKeys = (params: {
  resolveRetainedKeys: (params: { keys: string[]; sessions: SessionInfo[] }) => string[]
}): { expandedKeys: string[]; toggleKey: (params: { key: string }) => void } => {
  const { resolveRetainedKeys } = params
  const [expandedKeys, setExpandedKeys] = useState<string[]>([])

  useEffect(() => {
    return useAppStateStore.subscribe((nextState, previousState) => {
      if (nextState.sessions === previousState.sessions) {
        return
      }

      const nextSessions = nextState.sessions

      if (nextSessions === undefined) {
        setExpandedKeys([])

        return
      }

      if ((nextSessions.errorMessage ?? '') !== '') {
        return
      }

      setExpandedKeys((previousKeys) => {
        if (previousKeys.length === 0) {
          return previousKeys
        }

        const retainedKeys = resolveRetainedKeys({ keys: previousKeys, sessions: nextSessions.sessions })

        if (retainedKeys.length === previousKeys.length) {
          return previousKeys
        }

        return retainedKeys
      })
    })
  }, [resolveRetainedKeys])

  const toggleKey = (toggleParams: { key: string }): void => {
    const { key } = toggleParams

    setExpandedKeys((previousKeys) => {
      return sessionPresentationUtil.resolveToggledSessionKey({ key, keys: previousKeys })
    })
  }

  return { expandedKeys, toggleKey }
}
