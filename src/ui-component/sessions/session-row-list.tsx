import { type ReactElement } from 'react'
import { StyleSheet, View } from 'react-native'

import { type SessionInfo } from '@/business/model/session-model'
import { type SessionRowsModel } from '@/business/model/session-rows-model'
import { relayLinkFocusService } from '@/business/service/relay-link-focus-service'
import { useAppStateStore } from '@/business/store/app-state-store'
import { SessionRow } from '@/ui-component/dashboard/session-row'
import { constant } from '@/util/constant'
import { sessionPresentationUtil } from '@/util/session-presentation-util'

export const SessionsSessionRowList = (props: {
  isActive: boolean
  nowMs: number
  sessionRows: SessionRowsModel
  sessions: SessionInfo[]
}): ReactElement => {
  const { isActive, nowMs, sessionRows, sessions } = props
  const { expandedSubagentSessionKeys, refreshSession, refreshingSessionKeys, toggleSubagents } = sessionRows
  const finishedAtBySessionId = useAppStateStore((state) => {
    return state.finishedAtBySessionId
  })

  return (
    <View style={styles.list}>
      {sessions.map((session) => {
        const sessionKey = sessionPresentationUtil.resolveSessionKey({ session })

        return (
          <SessionRow
            finishedAtMs={finishedAtBySessionId[session.sessionId]}
            isActive={isActive}
            isRefreshing={refreshingSessionKeys.includes(sessionKey)}
            isSubagentsExpanded={expandedSubagentSessionKeys.includes(sessionKey)}
            key={sessionKey}
            nowMs={nowMs}
            onFocus={({ relayLink }) => {
              void relayLinkFocusService.openSessionInRelay({ relayLink })
            }}
            onRefresh={() => {
              refreshSession({ session })
            }}
            onToggleSubagents={() => {
              toggleSubagents({ key: sessionKey })
            }}
            pulseMs={constant.sessionPulse.finishedDefaultMs}
            session={session}
          />
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
  },
})
