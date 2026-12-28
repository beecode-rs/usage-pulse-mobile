import { type ReactElement, useCallback, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useExpandedSessionKeys } from '@/business/hook/use-expanded-session-keys'
import { useNowMs } from '@/business/hook/use-now-ms'
import { useSessionRows } from '@/business/hook/use-session-rows'
import { useTheme } from '@/business/hook/use-theme'
import { type SessionLayoutItem } from '@/business/model/session-layout-model'
import { type SessionInfo } from '@/business/model/session-model'
import { type ThemePalette } from '@/business/model/theme-model'
import { sessionLayoutService } from '@/business/service/session-layout-service'
import { stateSyncServiceSingleton } from '@/business/service/state-sync-service'
import { useAppActivityStore } from '@/business/store/app-activity-store'
import { useAppStateStore } from '@/business/store/app-state-store'
import { CommonEmptyBox } from '@/ui-component/common/empty-box'
import { SessionsSummaryLine } from '@/ui-component/dashboard/sessions-summary-line'
import { UnreachableHostsNote } from '@/ui-component/dashboard/unreachable-hosts-note'
import { SessionsSessionGroup } from '@/ui-component/sessions/session-group'
import { SessionsSessionRowList } from '@/ui-component/sessions/session-row-list'
import { constant } from '@/util/constant'
import { sessionPresentationUtil } from '@/util/session-presentation-util'

export const SessionsScreen = (props: { isFocused: boolean; onBackPress: () => void }): ReactElement => {
  const { isFocused, onBackPress } = props
  const snapshot = useAppStateStore((state) => {
    return state.sessions
  })
  const isAppActive = useAppActivityStore((state) => {
    return state.isAppActive
  })
  const [isRefreshing, setIsRefreshing] = useState(false)
  const resolveRetainedKeys = useCallback((params: { keys: string[]; sessions: SessionInfo[] }): string[] => {
    const { keys, sessions } = params

    return sessionLayoutService.resolveRetainedGroupKeys({ expandedGroupKeys: keys, sessions })
  }, [])
  const { expandedKeys, toggleKey } = useExpandedSessionKeys({ resolveRetainedKeys })
  const sessionRows = useSessionRows()
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const isActive = isFocused && isAppActive
  const nowMs = useNowMs({ isActive, tickIntervalMs: constant.sessionPulse.tickIntervalMs })
  const styles = createStyles({ theme })

  const handleRefresh = (): void => {
    setIsRefreshing(true)
    void stateSyncServiceSingleton()
      .refreshState()
      .finally(() => {
        setIsRefreshing(false)
      })
  }

  const renderRowList = (params: { key?: string; sessions: SessionInfo[] }): ReactElement => {
    const { key, sessions } = params

    return (
      <SessionsSessionRowList
        isActive={isActive}
        key={key}
        nowMs={nowMs}
        sessionRows={sessionRows}
        sessions={sessions}
      />
    )
  }

  const renderLayoutItem = (item: SessionLayoutItem): ReactElement => {
    if (item.kind === 'session') {
      const { session } = item

      return renderRowList({ key: sessionPresentationUtil.resolveSessionKey({ session }), sessions: [session] })
    }

    const { group } = item
    const isExpanded = expandedKeys.includes(group.key)
    const visibleSessions = sessionLayoutService.resolveVisibleGroupSessions({ group, isExpanded })

    return (
      <SessionsSessionGroup
        hostLabel={group.hostLabel}
        isActive={isActive}
        isExpanded={isExpanded}
        key={group.key}
        onToggle={() => {
          toggleKey({ key: group.key })
        }}
        path={group.cwd}
        status={sessionLayoutService.resolveSessionsStatus({ sessions: group.sessions })}
        summaryLabel={sessionLayoutService.resolveSessionGroupSummary({
          hiddenCount: group.sessions.length - visibleSessions.length,
          sessions: group.sessions,
        })}
        title={sessionPresentationUtil.resolveProjectLabel({ cwd: group.cwd })}
      >
        {renderRowList({ sessions: visibleSessions })}
      </SessionsSessionGroup>
    )
  }

  const renderBody = (): ReactElement => {
    if (snapshot === undefined) {
      return <CommonEmptyBox label="Waiting for the first poll…" />
    }

    if (snapshot.sessions.length === 0) {
      return <CommonEmptyBox label="No running sessions" />
    }

    return (
      <View style={styles.list}>
        {sessionLayoutService.resolveSessionLayout({ sessions: snapshot.sessions }).map(renderLayoutItem)}
      </View>
    )
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={onBackPress} style={styles.backWrapper}>
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Sessions</Text>
        <View style={styles.headerSpacer} />
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            colors={[theme.accent]}
            onRefresh={handleRefresh}
            refreshing={isRefreshing}
            tintColor={theme.accent}
          />
        }
      >
        {snapshot !== undefined && <SessionsSummaryLine sessions={snapshot.sessions} />}
        {snapshot !== undefined && <UnreachableHostsNote unreachableHosts={snapshot.unreachableHosts} />}
        {renderBody()}
      </ScrollView>
    </View>
  )
}

const createStyles = (params: { theme: ThemePalette }) => {
  const { theme } = params
  return StyleSheet.create({
    backText: {
      color: theme.accent,
      fontSize: 14,
      fontWeight: '600',
    },
    backWrapper: {
      paddingHorizontal: 4,
      paddingVertical: 2,
    },
    content: {
      flexGrow: 1,
      gap: 12,
      padding: 16,
    },
    header: {
      alignItems: 'center',
      backgroundColor: theme.background,
      borderBottomColor: theme.hairline,
      borderBottomWidth: 1,
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingBottom: 10,
      paddingHorizontal: 16,
    },
    headerSpacer: {
      width: 38,
    },
    headerTitle: {
      color: theme.text,
      fontSize: 16,
      fontWeight: '600',
    },
    list: {
      gap: 16,
    },
    screen: {
      backgroundColor: theme.background,
      flex: 1,
    },
  })
}
